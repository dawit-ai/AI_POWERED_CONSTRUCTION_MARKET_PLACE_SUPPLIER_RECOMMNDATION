import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField, TextAreaField } from '@/components/common/form-field'
import { MapPicker } from '@/components/map/map-picker'
import { Button } from '@/components/ui/button'
import {
  createAddress,
  deleteAddress,
  listAddresses,
  setDefaultAddress,
  updateAddress,
  type Address,
} from '@/features/addresses/address-api'
import { ApiError } from '@/lib/api'

const DEFAULT_LAT = 9.03
const DEFAULT_LNG = 38.74

export function BuyerAddressesPage() {
  const [addresses, setAddresses] = useState<Address[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [label, setLabel] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [phone, setPhone] = useState('')
  const [addressDescription, setAddressDescription] = useState('')
  const [latitude, setLatitude] = useState(DEFAULT_LAT)
  const [longitude, setLongitude] = useState(DEFAULT_LNG)
  const [isDefault, setIsDefault] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const result = await listAddresses()
      setAddresses(result.addresses)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load addresses.')
    }
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  function resetForm() {
    setEditingId(null)
    setLabel('')
    setRecipientName('')
    setPhone('')
    setAddressDescription('')
    setLatitude(DEFAULT_LAT)
    setLongitude(DEFAULT_LNG)
    setIsDefault(false)
  }

  function edit(address: Address) {
    setEditingId(address.id)
    setLabel(address.label)
    setRecipientName(address.recipientName)
    setPhone(address.phone)
    setAddressDescription(address.addressDescription)
    setLatitude(address.latitude)
    setLongitude(address.longitude)
    setIsDefault(address.isDefault)
    setError(null)
    setMessage(null)
  }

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
      () => setError('Unable to read your browser location. You can pick the location on the map.'),
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    setSaving(true)
    const input = {
      label,
      recipientName,
      phone,
      addressDescription,
      latitude,
      longitude,
      isDefault,
    }

    try {
      if (editingId) {
        await updateAddress(editingId, input)
        setMessage('Address updated.')
      } else {
        await createAddress(input)
        setMessage('Address added.')
      }
      resetForm()
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to save address.')
    } finally {
      setSaving(false)
    }
  }

  async function makeDefault(addressId: string) {
    setError(null)
    setMessage(null)
    try {
      await setDefaultAddress(addressId)
      setMessage('Default address updated.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to update default address.')
    }
  }

  async function remove(addressId: string) {
    setError(null)
    setMessage(null)
    try {
      await deleteAddress(addressId)
      setMessage('Address removed.')
      if (editingId === addressId) resetForm()
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to remove address.')
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Buyer account</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Delivery addresses</h1>
      <p className="mt-2 text-muted-foreground">
        Save delivery locations and select the authoritative coordinates used for supplier distance and delivery estimates.
      </p>

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}
      {message && (
        <p className="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
          {message}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.05fr]">
        <div className="space-y-4">
          {addresses.length === 0 && (
            <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
              No delivery addresses saved yet.
            </p>
          )}
          {addresses.map((address) => (
            <article key={address.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold tracking-tight">{address.label}</h2>
                    {address.isDefault && (
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {address.recipientName} · {address.phone}
                  </p>
                  <p className="mt-1 text-sm">{address.addressDescription}</p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {address.latitude.toFixed(6)}, {address.longitude.toFixed(6)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!address.isDefault && (
                    <Button type="button" size="sm" variant="outline" onClick={() => void makeDefault(address.id)}>
                      Set default
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="outline" onClick={() => edit(address)}>
                    Edit
                  </Button>
                  <Button type="button" size="sm" variant="destructive" onClick={() => void remove(address.id)}>
                    Delete
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>

        <form className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm" onSubmit={handleSubmit}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight">
              {editingId ? 'Edit address' : 'Add address'}
            </h2>
            {editingId && (
              <Button type="button" size="sm" variant="outline" onClick={resetForm}>
                Cancel edit
              </Button>
            )}
          </div>

          <FormField id="address-label" label="Label" value={label} onChange={(event) => setLabel(event.target.value)} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="address-recipient" label="Recipient name" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} required />
            <FormField id="address-phone" label="Phone number" value={phone} onChange={(event) => setPhone(event.target.value)} required />
          </div>
          <TextAreaField id="address-description" label="Address description" value={addressDescription} onChange={(event) => setAddressDescription(event.target.value)} required />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Map location</p>
            <Button type="button" size="sm" variant="outline" onClick={useMyLocation}>
              Use my location
            </Button>
          </div>
          <MapPicker latitude={latitude} longitude={longitude} onChange={(lat, lng) => { setLatitude(lat); setLongitude(lng) }} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="address-latitude" label="Latitude" type="number" step="any" value={latitude} onChange={(event) => setLatitude(Number(event.target.value))} required />
            <FormField id="address-longitude" label="Longitude" type="number" step="any" value={longitude} onChange={(event) => setLongitude(Number(event.target.value))} required />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isDefault} onChange={(event) => setIsDefault(event.target.checked)} />
            Use as default delivery address
          </label>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : editingId ? 'Save address' : 'Add address'}
          </Button>
        </form>
      </div>
    </section>
  )
}
