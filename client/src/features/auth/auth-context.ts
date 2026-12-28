import { createContext } from 'react'

export type UserRole = 'buyer' | 'supplier' | 'admin'

export interface AuthUser {
  id: string
  email: string
  role: UserRole
}

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
