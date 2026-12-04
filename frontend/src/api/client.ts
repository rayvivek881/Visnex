const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
const PREFIX = import.meta.env.VITE_API_PREFIX ?? '/api/v1'
const MAX_RETRIES = Number(import.meta.env.VITE_FETCH_MAX_RETRIES ?? 3)
const RETRY_DELAY_MS = Number(import.meta.env.VITE_FETCH_RETRY_DELAY_MS ?? 500)

const RETRYABLE_STATUS = [502, 503, 504]
const ACCESS_KEY = 'visnex.token'
const REFRESH_KEY = 'visnex.refresh'

let refreshInFlight: Promise<boolean> | null = null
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

export function setTokens(access: string | null, refresh: string | null): void {
  if (access) window.localStorage.setItem(ACCESS_KEY, access)
  else window.localStorage.removeItem(ACCESS_KEY)

  if (refresh) window.localStorage.setItem(REFRESH_KEY, refresh)
  else window.localStorage.removeItem(REFRESH_KEY)
}

export function onSessionExpired(handler: () => void): void {
  onSessionLost = handler
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

async function refreshSession(): Promise<boolean> {
  const refresh = getRefreshToken()
  if (!refresh) return false

  try {
    const response = await fetch(`${BASE_URL}${PREFIX}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    })

    if (!response.ok) {
      setTokens(null, null)
      return false
    }

    const body = await response.json()
    setTokens(body.token, body.refresh_token)
    return true
  } catch {
    return false
  }
}

function refreshOnce(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = refreshSession().finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

async function attempt<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${BASE_URL}${PREFIX}${path}`, { ...init, headers })
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? response.statusText)
  }

  return body as T
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let lastError: unknown = null
  let triedRefresh = false

  for (let round = 1; round <= MAX_RETRIES; round += 1) {
    try {
      return await attempt<T>(path, init)
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') {
        throw new CancelledError()
      }

      const unauthorised = caught instanceof ApiError && caught.status === 401
      const isAuthCall = path.startsWith('/auth/')

      if (unauthorised && !triedRefresh && !isAuthCall && getRefreshToken()) {
        triedRefresh = true
        if (await refreshOnce()) continue
        setTokens(null, null)
        onSessionLost?.()
        throw caught
      }

      if (unauthorised && !isAuthCall) {
        setTokens(null, null)
        onSessionLost?.()
        throw caught
      }

      lastError = caught

      const isNetworkFailure = !(caught instanceof ApiError)
      const isTransientStatus =
        caught instanceof ApiError && RETRYABLE_STATUS.includes(caught.status)

      if ((!isNetworkFailure && !isTransientStatus) || round === MAX_RETRIES) {
        break
      }

      await wait(RETRY_DELAY_MS * round)
    }
  }

  if (lastError instanceof ApiError) throw lastError
  throw new ApiError(0, 'Could not reach the server')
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
