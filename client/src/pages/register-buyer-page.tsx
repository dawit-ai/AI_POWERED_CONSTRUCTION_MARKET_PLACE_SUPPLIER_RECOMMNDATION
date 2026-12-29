import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField } from '@/components/common/form-field'
import { SimulatedEmailNotice } from '@/components/common/simulated-email-notice'
import { Button } from '@/components/ui/button'
import { registerBuyer, type RegistrationResponse } from '@/features/auth/auth-api'
import { AuthPageShell } from '@/features/auth/auth-page-shell'
import { ApiError } from '@/lib/api'

export function RegisterBuyerPage() {
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<RegistrationResponse | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    const form = new FormData(event.currentTarget)

    try {
      const registration = await registerBuyer({
        fullName: String(form.get('fullName') ?? ''),
        phone: String(form.get('phone') ?? ''),
        email: String(form.get('email') ?? ''),
        password: String(form.get('password') ?? ''),
      })
      setResult(registration)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to create the account.')
    } finally {
      setSubmitting(false)
    }
  }

  if (result) {
    return (
      <AuthPageShell
        title="Check your email"
        description="Your buyer account is created. Verify your email to activate it."
      >
        <div className="space-y-4">
          {result.simulatedEmail ? (
            <SimulatedEmailNotice email={result.simulatedEmail} />
          ) : (
            <p className="text-sm text-muted-foreground">
              A verification link has been generated for {result.user.email}.
            </p>
          )}
          <Button asChild className="w-full">
            <Link to="/login">Go to sign in</Link>
          </Button>
        </div>
      </AuthPageShell>
    )
  }

  return (
    <AuthPageShell
      title="Create a buyer account"
      description="Register to compare suppliers and place construction material orders."
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <ErrorAlert message={error} />
        <FormField id="buyer-full-name" name="fullName" label="Full name" required />
        <FormField id="buyer-phone" name="phone" label="Phone number" required />
        <FormField id="buyer-email" name="email" label="Email" type="email" required />
        <FormField
          id="buyer-password"
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, including a letter and a number."
          required
        />
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create buyer account'}
        </Button>
      </form>

      <p className="mt-5 text-sm text-muted-foreground">
        Already registered?{' '}
        <Link className="font-medium text-primary hover:underline" to="/login">
          Sign in
        </Link>
      </p>
    </AuthPageShell>
  )
}
