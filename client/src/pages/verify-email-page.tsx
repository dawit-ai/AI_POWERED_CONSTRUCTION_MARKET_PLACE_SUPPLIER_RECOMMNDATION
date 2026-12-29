import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ErrorAlert } from '@/components/common/error-alert'
import { Button } from '@/components/ui/button'
import { verifyEmail } from '@/features/auth/auth-api'
import { AuthPageShell } from '@/features/auth/auth-page-shell'
import { ApiError } from '@/lib/api'

type VerificationState =
  | { status: 'loading' }
  | { status: 'success'; email: string }
  | { status: 'error'; message: string }

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const started = useRef(false)
  const [state, setState] = useState<VerificationState>(
    token ? { status: 'loading' } : { status: 'error', message: 'Verification token is missing.' },
  )

  useEffect(() => {
    if (!token || started.current) {
      return
    }
    started.current = true

    void verifyEmail(token)
      .then((result) => setState({ status: 'success', email: result.user.email }))
      .catch((caught: unknown) => {
        setState({
          status: 'error',
          message: caught instanceof ApiError ? caught.message : 'Unable to verify the email.',
        })
      })
  }, [token])

  return (
    <AuthPageShell
      title={state.status === 'success' ? 'Email verified' : 'Verify your email'}
      description={
        state.status === 'success'
          ? 'Your account is active. You can now sign in.'
          : 'Complete email verification to activate your account.'
      }
    >
      {state.status === 'loading' && (
        <p className="text-sm text-muted-foreground">Verifying your email…</p>
      )}

      {state.status === 'success' && (
        <div className="space-y-4">
          <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
            {state.email} is verified.
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Continue to sign in</Link>
          </Button>
        </div>
      )}

      {state.status === 'error' && (
        <div className="space-y-4">
          <ErrorAlert message={state.message} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild className="flex-1">
              <Link to="/resend-verification">Request a new link</Link>
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link to="/login">Back to sign in</Link>
            </Button>
          </div>
        </div>
      )}
    </AuthPageShell>
  )
}
