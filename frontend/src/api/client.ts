const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
const PREFIX = import.meta.env.VITE_API_PREFIX ?? '/api/v1'
const MAX_RETRIES = Number(import.meta.env.VITE_FETCH_MAX_RETRIES ?? 3)
const RETRY_DELAY_MS = Number(import.meta.env.VITE_FETCH_RETRY_DELAY_MS ?? 500)

const RETRYABLE_STATUS = [502, 503, 504]
const TOKEN_KEY = 'visnex.token'

export function getToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) window.localStorage.setItem(TOKEN_KEY, token)
  else window.localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

export class CancelledError extends Error {
  constructor() {
    super('Cancelled')
    this.name = 'CancelledError'
  }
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

  for (let round = 1; round <= MAX_RETRIES; round += 1) {
    try {
      return await attempt<T>(path, init)
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') {
        throw new CancelledError()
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
