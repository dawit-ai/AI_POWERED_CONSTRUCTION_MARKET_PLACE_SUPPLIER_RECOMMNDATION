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

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const hasJsonBody = init?.body !== undefined && !(init.body instanceof FormData)
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(hasJsonBody ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  })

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
