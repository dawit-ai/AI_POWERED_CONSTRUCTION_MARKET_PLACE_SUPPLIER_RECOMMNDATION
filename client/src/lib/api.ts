import { getAccessToken, setAccessToken } from '@/lib/auth-token'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly requestId?: string
  readonly details?: unknown

  constructor(
    status: number,
    code: string,
    message: string,
    requestId?: string,
    details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.requestId = requestId
    this.details = details
  }
}

interface ApiErrorPayload {
  error?: {
    code?: string
    message?: string
    requestId?: string
    details?: unknown
  }
}

interface ApiSuccessPayload<T> {
  data: T
}

interface ApiRequestOptions {
  skipAuthRefresh?: boolean
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
let refreshPromise: Promise<string | null> | null = null

const AUTH_PATHS_WITHOUT_REFRESH = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/register/buyer',
  '/auth/register/supplier',
  '/auth/verify-email',
  '/auth/resend-verification',
  '/auth/forgot-password',
  '/auth/reset-password',
])

async function performRequest(path: string, init: RequestInit | undefined, token: string | null) {
  const hasJsonBody = init?.body !== undefined && !(init.body instanceof FormData)
  const headers = new Headers(init?.headers)

  if (hasJsonBody && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  })
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (response) => {
        if (!response.ok) {
          setAccessToken(null)
          return null
        }

        const payload = (await response.json().catch(() => null)) as
          | ApiSuccessPayload<{ accessToken?: string }>
          | null
        const token = payload?.data?.accessToken ?? null
        setAccessToken(token)
        return token
      })
      .catch(() => {
        setAccessToken(null)
        return null
      })
      .finally(() => {
        refreshPromise = null
      })
  }

  return refreshPromise
}

export async function apiFetch(
  path: string,
  init?: RequestInit,
  options: ApiRequestOptions = {},
): Promise<Response> {
  let response = await performRequest(path, init, getAccessToken())

  if (
    response.status === 401 &&
    !options.skipAuthRefresh &&
    !AUTH_PATHS_WITHOUT_REFRESH.has(path)
  ) {
    const refreshedToken = await refreshAccessToken()
    if (refreshedToken) {
      response = await performRequest(path, init, refreshedToken)
    }
  }

  return response
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
  options: ApiRequestOptions = {},
): Promise<T> {
  const response = await apiFetch(path, init, options)

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessPayload<T>
    | ApiErrorPayload
    | null

  if (!response.ok) {
    const errorPayload = (payload as ApiErrorPayload | null)?.error
    throw new ApiError(
      response.status,
      errorPayload?.code ?? 'REQUEST_FAILED',
      errorPayload?.message ?? 'The request could not be completed.',
      errorPayload?.requestId,
      errorPayload?.details,
    )
  }

  if (payload === null || !('data' in payload)) {
    throw new ApiError(response.status, 'INVALID_RESPONSE', 'The server response was not valid.')
  }

  return payload.data
}
