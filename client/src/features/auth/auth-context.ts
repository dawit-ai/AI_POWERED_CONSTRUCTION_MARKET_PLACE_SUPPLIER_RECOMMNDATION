import { createContext } from 'react'

export type UserRole = 'buyer' | 'supplier' | 'admin'

export interface AuthUser {
  id: string
  email: string
  role: UserRole
  accountStatus: 'pending_verification' | 'active' | 'suspended' | 'deactivated'
  emailVerifiedAt: string | null
  supplierApprovalStatus?: 'pending' | 'approved' | 'rejected'
}

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
