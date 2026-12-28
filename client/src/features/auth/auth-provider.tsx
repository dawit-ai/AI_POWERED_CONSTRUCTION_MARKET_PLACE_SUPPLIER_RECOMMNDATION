import { useMemo, useState, type ReactNode } from 'react'
import { AuthContext, type AuthContextValue, type AuthUser } from './auth-context'

interface AuthProviderProps {
  children: ReactNode
  initialUser?: AuthUser | null
}

export function AuthProvider({ children, initialUser = null }: AuthProviderProps) {
  const [user] = useState<AuthUser | null>(initialUser)

  const value = useMemo<AuthContextValue>(
    () => ({
      status: user ? 'authenticated' : 'anonymous',
      user,
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
