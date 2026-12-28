import { useEffect, useState } from 'react'
import { apiRequest, ApiError } from '@/lib/api'

export interface ApiHealth {
  status: 'ok'
  service: string
  version: string
  timestamp: string
}

type HealthState =
  | { status: 'loading' }
  | { status: 'ready'; health: ApiHealth }
  | { status: 'error'; message: string }

export function useApiHealth() {
  const [state, setState] = useState<HealthState>({ status: 'loading' })
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true

    async function loadHealth() {
      setState({ status: 'loading' })
      try {
        const health = await apiRequest<ApiHealth>('/health')
        if (active) {
          setState({ status: 'ready', health })
        }
      } catch (error) {
        if (!active) {
          return
        }
        const message =
          error instanceof ApiError
            ? error.message
            : 'Unable to reach the API health endpoint.'
        setState({ status: 'error', message })
      }
    }

    void loadHealth()

    return () => {
      active = false
    }
  }, [refreshKey])

  return {
    state,
    refresh: () => setRefreshKey((value) => value + 1),
  }
}
