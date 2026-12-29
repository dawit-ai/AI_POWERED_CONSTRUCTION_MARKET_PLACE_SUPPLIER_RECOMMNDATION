import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField } from '@/components/common/form-field'
import { Button } from '@/components/ui/button'
import { AuthPageShell } from '@/features/auth/auth-page-shell'
import { useAuth } from '@/features/auth/use-auth'
import { ApiError } from '@/lib/api'

interface LocationState {
  from?: string
}

export function LoginPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as LocationState | null)?.from ?? '/account'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated') {
    return <Navigate to={from} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      await login(email, password)
      navigate(from, { replace: true })
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthPageShell title="Sign in" description="Access your marketplace account.">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <ErrorAlert message={error} />
        <FormField
          id="login-email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <FormField
          id="login-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <div className="mt-5 space-y-2 text-sm text-muted-foreground">
        <p>
          New buyer?{' '}
          <Link className="font-medium text-primary hover:underline" to="/register/buyer">
            Create a buyer account
          </Link>
        </p>
        <p>
          New supplier?{' '}
          <Link className="font-medium text-primary hover:underline" to="/register/supplier">
            Apply as a supplier
          </Link>
        </p>
        <p>
          <Link className="font-medium text-primary hover:underline" to="/forgot-password">
            Forgot your password?
          </Link>
        </p>
        <p>
          Need a new verification link?{' '}
          <Link className="font-medium text-primary hover:underline" to="/resend-verification">
            Resend verification
          </Link>
        </p>
      </div>
    </AuthPageShell>
  )
}
