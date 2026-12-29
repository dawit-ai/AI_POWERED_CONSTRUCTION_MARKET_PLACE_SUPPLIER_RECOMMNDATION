import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../src/App'

const healthPayload = {
  data: {
    status: 'ok',
    service: 'construction-material-marketplace-api',
    version: '0.1.0',
    timestamp: '2026-12-23T12:00:00.000Z',
  },
}

function mockFetch() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url

    if (url.includes('/auth/refresh')) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'UNAUTHENTICATED',
            message: 'A refresh token is required.',
            requestId: 'test',
          },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      )
    }

    return new Response(JSON.stringify(healthPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
}

describe('Phase 1 application shell', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the foundation overview and reads API health', async () => {
    const fetchSpy = mockFetch()

    render(<App />)

    expect(screen.getByText('Construction Marketplace')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /the right materials/i })).toBeInTheDocument()
    expect(screen.getByText('Checking the API…')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('API connection ready')).toBeInTheDocument()
    })

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/health',
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('shows an error state when the API is unavailable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'))

    render(<App />)

    await waitFor(() => {
      expect(screen.getByText('API is not reachable')).toBeInTheDocument()
    })

    expect(screen.getByText(/unable to reach the api health endpoint/i)).toBeInTheDocument()
  })
})
