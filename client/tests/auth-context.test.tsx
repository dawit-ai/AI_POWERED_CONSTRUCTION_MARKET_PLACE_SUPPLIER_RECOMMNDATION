import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '@/features/auth/auth-provider'
import { useAuth } from '@/features/auth/use-auth'

function AuthProbe() {
  const { status, user } = useAuth()
  return <p>{`${status}:${user?.role ?? 'none'}`}</p>
}

describe('Phase 4 auth context', () => {
  it('starts anonymous without an initial user', () => {
    render(
      <AuthProvider autoRefresh={false}>
        <AuthProbe />
      </AuthProvider>,
    )

    expect(screen.getByText('anonymous:none')).toBeInTheDocument()
  })

  it('exposes an authenticated user when provided', () => {
    render(
      <AuthProvider
        initialUser={{
          id: 'user-1',
          email: 'buyer@example.com',
          role: 'buyer',
          accountStatus: 'active',
          emailVerifiedAt: '2026-12-29T00:00:00.000Z',
        }}
      >
        <AuthProbe />
      </AuthProvider>,
    )

    expect(screen.getByText('authenticated:buyer')).toBeInTheDocument()
  })
})
