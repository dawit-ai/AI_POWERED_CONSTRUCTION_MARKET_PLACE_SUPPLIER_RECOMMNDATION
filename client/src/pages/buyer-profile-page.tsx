import { useEffect, useState, type FormEvent } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField } from '@/components/common/form-field'
import { Button } from '@/components/ui/button'
import { getBuyerProfile, updateBuyerProfile, type BuyerProfile } from '@/features/profile/profile-api'
import { ApiError } from '@/lib/api'

export function BuyerProfilePage() {
  const [profile, setProfile] = useState<BuyerProfile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void getBuyerProfile()
      .then((result) => setProfile(result.profile))
      .catch((caught: unknown) => {
        setError(caught instanceof ApiError ? caught.message : 'Unable to load your profile.')
      })
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSuccess(null)
    setSaving(true)
    const form = new FormData(event.currentTarget)

    try {
      const result = await updateBuyerProfile({
        fullName: String(form.get('fullName') ?? ''),
        phone: String(form.get('phone') ?? ''),
      })
      setProfile(result.profile)
      setSuccess('Buyer profile updated.')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to update your profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Buyer account</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Buyer profile</h1>
      <p className="mt-2 text-muted-foreground">Keep your contact details current.</p>

      {error && <div className="mt-6"><ErrorAlert message={error} /></div>}
      {success && (
        <p className="mt-6 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
          {success}
        </p>
      )}

      {profile && (
        <form
          key={profile.userId}
          className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm"
          onSubmit={handleSubmit}
        >
          <FormField
            id="buyer-profile-name"
            name="fullName"
            label="Full name"
            defaultValue={profile.fullName}
            required
          />
          <FormField
            id="buyer-profile-phone"
            name="phone"
            label="Phone number"
            defaultValue={profile.phone}
            required
          />
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </Button>
        </form>
      )}
    </section>
  )
}
