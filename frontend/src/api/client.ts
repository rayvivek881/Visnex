const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
const PREFIX = import.meta.env.VITE_API_PREFIX ?? '/api/v1'
const configuredAttempts = Number(import.meta.env.VITE_FETCH_MAX_RETRIES ?? 3)
const MAX_ATTEMPTS = Number.isInteger(configuredAttempts)
  ? Math.max(1, configuredAttempts)
  : 3
const RETRY_DELAY_MS = Number(import.meta.env.VITE_FETCH_RETRY_DELAY_MS ?? 500)

const RETRYABLE_STATUS = [502, 503, 504]
const ACCESS_KEY = 'visnex.token'
const REFRESH_KEY = 'visnex.refresh'
const PUBLIC_AUTH_PATHS = new Set([
  '/auth/login',
  '/auth/signup',
  '/auth/logout',
  '/auth/refresh',
])

let refreshInFlight: Promise<void> | null = null
let lastRotation: { from: string | null; to: string } | null = null
let sessionVersion = 0
let onSessionLost: (() => void) | null = null

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

export class CancelledError extends Error {
  constructor() {
    super('Cancelled')
    this.name = 'CancelledError'
  }
}

export function getToken(): string | null {
  return window.localStorage.getItem(ACCESS_KEY)
}

export function getRefreshToken(): string | null {
  return window.localStorage.getItem(REFRESH_KEY)
}

function storeTokens(access: string | null, refresh: string | null): void {
  if (access) window.localStorage.setItem(ACCESS_KEY, access)
  else window.localStorage.removeItem(ACCESS_KEY)

  if (refresh) window.localStorage.setItem(REFRESH_KEY, refresh)
  else window.localStorage.removeItem(REFRESH_KEY)
}

export function setTokens(access: string | null, refresh: string | null): void {
  sessionVersion += 1
  refreshInFlight = null
  lastRotation = null
  storeTokens(access, refresh)
}

export function onSessionExpired(handler: () => void): void {
  onSessionLost = handler
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

async function refreshSession(refresh: string): Promise<void> {
  const previousAccess = getToken()
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${PREFIX}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    })
  } catch {
    throw new ApiError(0, 'Could not reach the server')
  }

  const body = await response.json().catch(() => null)
  if (getRefreshToken() !== refresh) throw new CancelledError()
  if (!response.ok) {
    if (response.status === 401) {
      setTokens(null, null)
      onSessionLost?.()
    }
    throw new ApiError(response.status, body?.error ?? response.statusText)
  }

  if (!body?.token || !body?.refresh_token) {
    throw new ApiError(response.status, 'Invalid session response')
  }
  lastRotation = { from: previousAccess, to: body.token }
  storeTokens(body.token, body.refresh_token)
}

function refreshOnce(refresh: string): Promise<void> {
  if (!refreshInFlight) {
    const pending = refreshSession(refresh).finally(() => {
      if (refreshInFlight === pending) refreshInFlight = null
    })
    refreshInFlight = pending
  }
  return refreshInFlight
}

async function attempt<T>(
  path: string,
  token: string | null,
  init?: RequestInit,
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${BASE_URL}${PREFIX}${path}`, { ...init, headers })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new ApiError(response.status, body?.error ?? response.statusText)
  }

  return response.json() as Promise<T>
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let triedRefresh = false
  let round = 1
  let token = getToken()
  const version = sessionVersion
  const retryable = !init?.method || path.startsWith('/visualizations/')

  while (true) {
    if (version !== sessionVersion || init?.signal?.aborted) throw new CancelledError()
    const currentToken = getToken()
    if (currentToken !== token) {
      if (!lastRotation || lastRotation.from !== token || lastRotation.to !== currentToken) {
        throw new CancelledError()
      }
      token = currentToken
    }
    try {
      return await attempt<T>(path, token, init)
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') {
        throw new CancelledError()
      }

      const unauthorised = caught instanceof ApiError && caught.status === 401
      if (unauthorised && !PUBLIC_AUTH_PATHS.has(path)) {
        if (version !== sessionVersion) throw new CancelledError()
        const refresh = getRefreshToken()
        if (!triedRefresh && refresh) {
          triedRefresh = true
          if (token === getToken()) await refreshOnce(refresh)
          continue
        }
        if (token !== getToken()) throw new CancelledError()
        setTokens(null, null)
        onSessionLost?.()
        throw caught
      }

      const isNetworkFailure = !(caught instanceof ApiError)
      const isTransientStatus =
        caught instanceof ApiError && RETRYABLE_STATUS.includes(caught.status)

      if (!retryable || round >= MAX_ATTEMPTS || (!isNetworkFailure && !isTransientStatus)) {
        if (caught instanceof ApiError) throw caught
        throw new ApiError(0, 'Could not reach the server')
      }

      await wait(RETRY_DELAY_MS * round)
      round += 1
    }
  }
}

export function get<T>(path: string): Promise<T> {
  return request<T>(path)
}

export function remove<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'DELETE' })
}

export function post<T>(path: string, payload: unknown, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { method: 'POST', body: JSON.stringify(payload), signal })
}

export function put<T>(path: string, payload: unknown, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { method: 'PUT', body: JSON.stringify(payload), signal })
}
