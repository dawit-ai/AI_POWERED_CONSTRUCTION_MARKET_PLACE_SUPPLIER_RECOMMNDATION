import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField } from '@/components/common/form-field'
import { SimulatedEmailNotice } from '@/components/common/simulated-email-notice'
import { Button } from '@/components/ui/button'
import { forgotPassword, type SimulatedEmailResponse } from '@/features/auth/auth-api'
import { AuthPageShell } from '@/features/auth/auth-page-shell'
import { ApiError } from '@/lib/api'

export function ForgotPasswordPage() {
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<SimulatedEmailResponse | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    const form = new FormData(event.currentTarget)

    try {
      setResult(await forgotPassword(String(form.get('email') ?? '')))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to generate a reset link.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthPageShell
      title="Forgot password"
      description="Generate a simulated password-reset link for your account."
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <ErrorAlert message={error} />
        <FormField id="forgot-email" name="email" label="Email" type="email" required />
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Generating link…' : 'Generate reset link'}
        </Button>
      </form>

      {result && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-muted-foreground">{result.message}</p>
          {result.simulatedEmail && <SimulatedEmailNotice email={result.simulatedEmail} />}
        </div>
      )}

      <p className="mt-5 text-sm text-muted-foreground">
        <Link className="font-medium text-primary hover:underline" to="/login">
          Back to sign in
        </Link>
      </p>
    </AuthPageShell>
  )
}
