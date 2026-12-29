import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField } from '@/components/common/form-field'
import { Button } from '@/components/ui/button'
import { resetPassword } from '@/features/auth/auth-api'
import { AuthPageShell } from '@/features/auth/auth-page-shell'
import { ApiError } from '@/lib/api'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const form = new FormData(event.currentTarget)
    const newPassword = String(form.get('newPassword') ?? '')
    const confirmPassword = String(form.get('confirmPassword') ?? '')

    if (!token) {
      setError('Password reset token is missing.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await resetPassword(token, newPassword)
      setSuccess(true)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to reset the password.')
    } finally {
      setSubmitting(false)
    }
  }

  if (success) {
    return (
      <AuthPageShell
        title="Password updated"
        description="Your password has been reset. Sign in with your new password."
      >
        <Button asChild className="w-full">
          <Link to="/login">Continue to sign in</Link>
        </Button>
      </AuthPageShell>
    )
  }

  return (
    <AuthPageShell
      title="Reset password"
      description="Choose a new password for your account."
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <ErrorAlert message={error} />
        <FormField
          id="reset-password"
          name="newPassword"
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, including a letter and a number."
          required
        />
        <FormField
          id="reset-confirm-password"
          name="confirmPassword"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
        />
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Updating password…' : 'Reset password'}
        </Button>
      </form>
    </AuthPageShell>
  )
}
