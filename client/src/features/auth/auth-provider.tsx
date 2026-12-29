import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setAccessToken } from '@/lib/auth-token'
import { loginRequest, logoutRequest, refreshSession } from './auth-api'
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatus,
  type AuthUser,
} from './auth-context'

interface AuthProviderProps {
  children: ReactNode
  initialUser?: AuthUser | null
  autoRefresh?: boolean
}

export function AuthProvider({
  children,
  initialUser = null,
  autoRefresh = true,
}: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(initialUser)
  const [status, setStatus] = useState<AuthStatus>(
    initialUser ? 'authenticated' : autoRefresh ? 'loading' : 'anonymous',
  )

  useEffect(() => {
    if (!autoRefresh || initialUser) {
      return
    }

    let active = true

    async function restoreSession() {
      try {
        const session = await refreshSession()
        if (!session.user || !session.accessToken) {
          throw new Error('Invalid session response.')
        }
        if (!active) {
          return
        }
        setAccessToken(session.accessToken)
        setUser(session.user)
        setStatus('authenticated')
      } catch {
        if (!active) {
          return
        }
        setAccessToken(null)
        setUser(null)
        setStatus('anonymous')
      }
    }

    void restoreSession()

    return () => {
      active = false
    }
  }, [autoRefresh, initialUser])

  const login = useCallback(async (email: string, password: string) => {
    const session = await loginRequest(email, password)
    setAccessToken(session.accessToken)
    setUser(session.user)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } finally {
      setAccessToken(null)
      setUser(null)
      setStatus('anonymous')
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      login,
      logout,
    }),
    [status, user, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
