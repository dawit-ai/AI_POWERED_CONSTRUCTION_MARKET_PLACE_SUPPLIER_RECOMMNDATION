import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField, TextAreaField } from '@/components/common/form-field'
import { SimulatedEmailNotice } from '@/components/common/simulated-email-notice'
import { Button } from '@/components/ui/button'
import { registerSupplier, type RegistrationResponse } from '@/features/auth/auth-api'
import { AuthPageShell } from '@/features/auth/auth-page-shell'
import { ApiError } from '@/lib/api'

export function RegisterSupplierPage() {
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<RegistrationResponse | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    const form = new FormData(event.currentTarget)

    try {
      const registration = await registerSupplier({
        ownerName: String(form.get('ownerName') ?? ''),
        businessName: String(form.get('businessName') ?? ''),
        phone: String(form.get('phone') ?? ''),
        email: String(form.get('email') ?? ''),
        password: String(form.get('password') ?? ''),
        addressDescription: String(form.get('addressDescription') ?? ''),
        latitude: Number(form.get('latitude') ?? 0),
        longitude: Number(form.get('longitude') ?? 0),
        tin: String(form.get('tin') ?? ''),
        licenseNumber: String(form.get('licenseNumber') ?? ''),
      })
      setResult(registration)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to submit the application.')
    } finally {
      setSubmitting(false)
    }
  }

  if (result) {
    return (
      <AuthPageShell
        title="Supplier application received"
        description="Verify your email to activate your account. Your supplier profile remains pending administrator approval."
      >
        <div className="space-y-4">
          {result.simulatedEmail ? (
            <SimulatedEmailNotice email={result.simulatedEmail} />
          ) : (
            <p className="text-sm text-muted-foreground">
              A verification link has been generated for {result.user.email}.
            </p>
          )}
          <p className="rounded-lg bg-muted px-3 py-2 text-xs leading-5 text-muted-foreground">
            Business license document upload and administrator review are completed in the supplier
            approval workflow.
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Go to sign in</Link>
          </Button>
        </div>
      </AuthPageShell>
    )
  }

  return (
    <AuthPageShell
      title="Apply as a supplier"
      description="Register your construction material business for administrator approval."
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <ErrorAlert message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="supplier-owner" name="ownerName" label="Owner name" required />
          <FormField id="supplier-business" name="businessName" label="Business name" required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="supplier-phone" name="phone" label="Phone number" required />
          <FormField id="supplier-email" name="email" label="Email" type="email" required />
        </div>
        <FormField
          id="supplier-password"
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, including a letter and a number."
          required
        />
        <TextAreaField
          id="supplier-address"
          name="addressDescription"
          label="Physical business address"
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="supplier-latitude"
            name="latitude"
            label="Latitude"
            type="number"
            step="any"
            min="-90"
            max="90"
            required
          />
          <FormField
            id="supplier-longitude"
            name="longitude"
            label="Longitude"
            type="number"
            step="any"
            min="-180"
            max="180"
            required
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="supplier-tin" name="tin" label="TIN" required />
          <FormField id="supplier-license" name="licenseNumber" label="Business license number" required />
        </div>
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Submitting application…' : 'Submit supplier application'}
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
