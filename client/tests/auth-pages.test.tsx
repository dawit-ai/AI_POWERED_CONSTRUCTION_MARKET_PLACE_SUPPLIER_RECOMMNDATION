import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '@/features/auth/auth-provider'
import { ProtectedRoute } from '@/features/auth/protected-route'
import { LoginPage } from '@/pages/login-page'

describe('Phase 4 auth pages', () => {
  it('renders the login screen for anonymous users', () => {
    render(
      <AuthProvider autoRefresh={false}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
  })

  it('redirects anonymous users away from protected routes', () => {
    render(
      <AuthProvider autoRefresh={false}>
        <MemoryRouter initialEntries={['/account']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/account" element={<p>Private account page</p>} />
            </Route>
            <Route path="/login" element={<p>Login destination</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    )

    expect(screen.getByText('Login destination')).toBeInTheDocument()
    expect(screen.queryByText('Private account page')).not.toBeInTheDocument()
  })
})
