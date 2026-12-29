import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField, TextAreaField } from '@/components/common/form-field'
import { Button } from '@/components/ui/button'
import {
  getSupplierProfile,
  resubmitSupplierProfile,
  updateSupplierProfile,
  uploadSupplierLicense,
  type SupplierProfileResponse,
} from '@/features/profile/profile-api'
import { ApiError } from '@/lib/api'

export function SupplierProfilePage() {
  const [data, setData] = useState<SupplierProfileResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [resubmitting, setResubmitting] = useState(false)
  const [licenseFile, setLicenseFile] = useState<File | null>(null)

  const load = useCallback(async () => {
    try {
      setData(await getSupplierProfile())
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load supplier profile.')
    }
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    setSaving(true)
    const form = new FormData(event.currentTarget)
    const radius = String(form.get('maxDeliveryRadiusKm') ?? '').trim()
    const threshold = String(form.get('freeDeliveryThreshold') ?? '').trim()

    try {
      await updateSupplierProfile({
        ownerName: String(form.get('ownerName') ?? ''),
        businessName: String(form.get('businessName') ?? ''),
        phone: String(form.get('phone') ?? ''),
        addressDescription: String(form.get('addressDescription') ?? ''),
        latitude: Number(form.get('latitude') ?? 0),
        longitude: Number(form.get('longitude') ?? 0),
        tin: String(form.get('tin') ?? ''),
        licenseNumber: String(form.get('licenseNumber') ?? ''),
        maxDeliveryRadiusKm: radius ? Number(radius) : null,
        deliveryFee: Number(form.get('deliveryFee') ?? 0),
        freeDeliveryThreshold: threshold ? Number(threshold) : null,
      })
      await load()
      setMessage('Supplier profile updated.')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to update supplier profile.')
    } finally {
      setSaving(false)
    }
  }

  async function handleUpload() {
    setError(null)
    setMessage(null)
    if (!licenseFile) {
      setError('Choose a business license file first.')
      return
    }
    setUploading(true)
    try {
      await uploadSupplierLicense(licenseFile)
      setLicenseFile(null)
      await load()
      setMessage('Business license uploaded for review.')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to upload the license.')
    } finally {
      setUploading(false)
    }
  }

  async function handleResubmit() {
    setError(null)
    setMessage(null)
    setResubmitting(true)
    try {
      setData(await resubmitSupplierProfile())
      setMessage('Application resubmitted for administrator review.')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to resubmit the application.')
    } finally {
      setResubmitting(false)
    }
  }

  if (!data) {
    return (
      <section className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorAlert message={error} />
        {!error && <p className="text-sm text-muted-foreground">Loading supplier profile…</p>}
      </section>
    )
  }

  const { profile, currentLicense, activeFulfillmentGrant } = data

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Supplier account</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Supplier profile</h1>
      <p className="mt-2 text-muted-foreground">
        Manage business details, delivery settings, and the business license.
      </p>

      {error && <div className="mt-6"><ErrorAlert message={error} /></div>}
      {message && (
        <p className="mt-6 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
          {message}
        </p>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <StatusCard label="Approval status" value={profile.approvalStatus} />
        <StatusCard label="License status" value={currentLicense?.validationStatus ?? 'not uploaded'} />
        <StatusCard
          label="Fulfillment access"
          value={activeFulfillmentGrant ? `active until ${new Date(activeFulfillmentGrant.expiresAt).toLocaleString()}` : 'none'}
        />
      </div>

      {profile.rejectionReason && (
        <p className="mt-4 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          Rejection reason: {profile.rejectionReason}
        </p>
      )}

      {profile.approvalStatus === 'rejected' && (
        <div className="mt-4">
          <Button type="button" onClick={() => void handleResubmit()} disabled={resubmitting}>
            {resubmitting ? 'Resubmitting…' : 'Resubmit for approval'}
          </Button>
        </div>
      )}

      <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold tracking-tight">Business license</h2>
        {currentLicense ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {currentLicense.originalFileName} · {(currentLicense.fileSizeBytes / 1024).toFixed(1)} KB ·{' '}
            {currentLicense.validationStatus}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No business license uploaded yet.</p>
        )}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="license-file" className="text-sm font-medium">
              Upload JPG, PNG, or PDF (maximum 5 MB)
            </label>
            <input
              id="license-file"
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              className="mt-2 block w-full text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-medium file:text-primary-foreground"
              onChange={(event) => setLicenseFile(event.target.files?.[0] ?? null)}
            />
          </div>
          <Button type="button" variant="outline" onClick={() => void handleUpload()} disabled={uploading}>
            {uploading ? 'Uploading…' : 'Upload license'}
          </Button>
        </div>
      </div>

      <form
        key={profile.updatedAt}
        className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm"
        onSubmit={handleSave}
      >
        <h2 className="text-lg font-semibold tracking-tight">Business details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="supplier-profile-owner" name="ownerName" label="Owner name" defaultValue={profile.ownerName} required />
          <FormField id="supplier-profile-business" name="businessName" label="Business name" defaultValue={profile.businessName} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="supplier-profile-phone" name="phone" label="Phone number" defaultValue={profile.phone} required />
          <FormField id="supplier-profile-tin" name="tin" label="TIN" defaultValue={profile.tin} required />
        </div>
        <TextAreaField id="supplier-profile-address" name="addressDescription" label="Physical business address" defaultValue={profile.addressDescription} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="supplier-profile-lat" name="latitude" label="Latitude" type="number" step="any" defaultValue={profile.latitude} required />
          <FormField id="supplier-profile-lng" name="longitude" label="Longitude" type="number" step="any" defaultValue={profile.longitude} required />
        </div>
        <FormField id="supplier-profile-license-number" name="licenseNumber" label="Business license number" defaultValue={profile.licenseNumber} required />
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField id="supplier-profile-radius" name="maxDeliveryRadiusKm" label="Max delivery radius (km)" type="number" step="any" min="0" defaultValue={profile.maxDeliveryRadiusKm ?? ''} />
          <FormField id="supplier-profile-fee" name="deliveryFee" label="Delivery fee" type="number" step="0.01" min="0" defaultValue={profile.deliveryFee} required />
          <FormField id="supplier-profile-threshold" name="freeDeliveryThreshold" label="Free delivery threshold" type="number" step="0.01" min="0" defaultValue={profile.freeDeliveryThreshold ?? ''} />
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save supplier profile'}
        </Button>
      </form>
    </section>
  )
}

function StatusCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold capitalize">{value}</p>
    </div>
  )
}
