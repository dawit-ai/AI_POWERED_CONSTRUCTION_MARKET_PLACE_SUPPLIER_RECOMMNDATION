import { useEffect, useState, type FormEvent } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField } from '@/components/common/form-field'
import { MapPicker } from '@/components/map/map-picker'
import { Button } from '@/components/ui/button'
import { getSupplierProfile, updateSupplierLocation } from '@/features/profile/profile-api'
import { ApiError } from '@/lib/api'

export function SupplierLocationPage() {
  const [latitude, setLatitude] = useState(9.03)
  const [longitude, setLongitude] = useState(38.74)
  const [radius, setRadius] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void getSupplierProfile()
      .then((result) => {
        setLatitude(result.profile.latitude)
        setLongitude(result.profile.longitude)
        setRadius(result.profile.maxDeliveryRadiusKm === null ? '' : String(result.profile.maxDeliveryRadiusKm))
        setLoaded(true)
      })
      .catch((caught: unknown) => {
        setError(caught instanceof ApiError ? caught.message : 'Unable to load supplier location.')
      })
  }, [])

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Browser geolocation is not supported.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(Number(position.coords.latitude.toFixed(7)))
        setLongitude(Number(position.coords.longitude.toFixed(7)))
      },
      () => setError('Unable to read your browser location. Pick the point on the map instead.'),
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    setSaving(true)
    try {
      await updateSupplierLocation({
        latitude,
        longitude,
        maxDeliveryRadiusKm: radius.trim() ? Number(radius) : null,
      })
      setMessage('Supplier location and delivery radius updated.')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to update supplier location.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Supplier account</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Business location</h1>
      <p className="mt-2 text-muted-foreground">
        Set your one base location and optional maximum delivery radius. Buyers use this location for distance and delivery estimates.
      </p>

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}
      {message && (
        <p className="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
          {message}
        </p>
      )}

      {loaded && (
        <form className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm" onSubmit={handleSubmit}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Map location</p>
            <Button type="button" size="sm" variant="outline" onClick={useMyLocation}>
              Use my location
            </Button>
          </div>
          <MapPicker latitude={latitude} longitude={longitude} onChange={(lat, lng) => { setLatitude(lat); setLongitude(lng) }} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="supplier-location-lat" label="Latitude" type="number" step="any" value={latitude} onChange={(event) => setLatitude(Number(event.target.value))} required />
            <FormField id="supplier-location-lng" label="Longitude" type="number" step="any" value={longitude} onChange={(event) => setLongitude(Number(event.target.value))} required />
          </div>
          <FormField
            id="supplier-location-radius"
            label="Maximum delivery radius (km)"
            type="number"
            step="any"
            min="0"
            value={radius}
            onChange={(event) => setRadius(event.target.value)}
            hint="Leave empty for no radius restriction."
          />
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save location'}
          </Button>
        </form>
      )}
    </section>
  )
}
