import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField } from '@/components/common/form-field'
import { Button } from '@/components/ui/button'
import {
  activateOffer,
  createOffer,
  deactivateOffer,
  listPublicMaterials,
  listSupplierOffers,
  updateOffer,
  type Material,
  type SupplierOffer,
} from '@/features/catalog/catalog-api'
import { ApiError } from '@/lib/api'

export function SupplierOffersPage() {
  const [materials, setMaterials] = useState<Material[]>([])
  const [offers, setOffers] = useState<SupplierOffer[]>([])
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    try {
      const [offerResult, materialResult] = await Promise.all([
        listSupplierOffers(),
        listPublicMaterials(),
      ])
      setOffers(offerResult.offers)
      setMaterials(materialResult.materials)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load offers.')
    }
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    setCreating(true)
    const formElement = event.currentTarget
    const form = new FormData(formElement)

    try {
      await createOffer({
        materialId: String(form.get('materialId') ?? ''),
        unitPrice: Number(form.get('unitPrice') ?? 0),
        stockQuantity: Number(form.get('stockQuantity') ?? 0),
        preparationMinutes: Number(form.get('preparationMinutes') ?? 0),
      })
      formElement.reset()
      setMessage('Offer created.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to create offer.')
    } finally {
      setCreating(false)
    }
  }

  async function handleUpdate(offerId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    const form = new FormData(event.currentTarget)
    try {
      await updateOffer(offerId, {
        unitPrice: Number(form.get('unitPrice') ?? 0),
        stockQuantity: Number(form.get('stockQuantity') ?? 0),
        preparationMinutes: Number(form.get('preparationMinutes') ?? 0),
      })
      setMessage('Offer updated.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to update offer.')
    }
  }

  async function toggleOffer(offer: SupplierOffer) {
    setError(null)
    setMessage(null)
    try {
      if (offer.isActive) {
        await deactivateOffer(offer.id)
        setMessage('Offer deactivated.')
      } else {
        await activateOffer(offer.id)
        setMessage('Offer activated.')
      }
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to change offer status.')
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Supplier catalog</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">My offers</h1>
      <p className="mt-2 text-muted-foreground">
        Publish one active offer per approved material, then manage price, stock, and preparation time.
      </p>

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}
      {message && (
        <p className="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
          {message}
        </p>
      )}

      <form className="mt-6 grid gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm md:grid-cols-2" onSubmit={handleCreate}>
        <div className="md:col-span-2">
          <label htmlFor="offer-material" className="text-sm font-medium">Material</label>
          <select
            id="offer-material"
            name="materialId"
            className="mt-1 block h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            required
          >
            <option value="">Select a material</option>
            {materials.map((material) => (
              <option key={material.id} value={material.id}>
                {material.name} ({material.unit})
              </option>
            ))}
          </select>
        </div>
        <FormField id="offer-price" name="unitPrice" label="Unit price" type="number" step="0.01" min="0" required />
        <FormField id="offer-stock" name="stockQuantity" label="Stock quantity" type="number" step="0.001" min="0" required />
        <FormField id="offer-prep" name="preparationMinutes" label="Preparation time (minutes)" type="number" min="0" required />
        <div className="flex items-end md:col-span-2">
          <Button type="submit" disabled={creating}>{creating ? 'Creating…' : 'Create offer'}</Button>
        </div>
      </form>

      <div className="mt-6 space-y-4">
        {offers.length === 0 && (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            You have not created any offers yet.
          </p>
        )}
        {offers.map((offer) => (
          <article key={offer.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">{offer.materialName}</h2>
                <p className="text-sm text-muted-foreground">
                  {offer.categoryName} · {offer.materialUnit}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className={`rounded-full px-2 py-1 ${offer.isActive ? 'bg-emerald-500/10 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
                    {offer.isActive ? 'Active' : 'Inactive'}
                  </span>
                  {offer.deactivationReason && (
                    <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">
                      {offer.deactivationReason.replaceAll('_', ' ')}
                    </span>
                  )}
                </div>
              </div>
              <Button type="button" size="sm" variant={offer.isActive ? 'outline' : 'default'} onClick={() => void toggleOffer(offer)}>
                {offer.isActive ? 'Deactivate' : 'Activate'}
              </Button>
            </div>

            <form
              key={`${offer.id}-${offer.updatedAt}`}
              className="mt-4 grid gap-3 md:grid-cols-4 md:items-end"
              onSubmit={(event) => void handleUpdate(offer.id, event)}
            >
              <FormField id={`price-${offer.id}`} name="unitPrice" label="Unit price" type="number" step="0.01" min="0" defaultValue={offer.unitPrice} required />
              <FormField id={`stock-${offer.id}`} name="stockQuantity" label="Stock" type="number" step="0.001" min="0" defaultValue={offer.stockQuantity} required />
              <FormField id={`prep-${offer.id}`} name="preparationMinutes" label="Prep minutes" type="number" min="0" defaultValue={offer.preparationMinutes} required />
              <Button type="submit" size="sm">Save changes</Button>
            </form>
          </article>
        ))}
      </div>
    </section>
  )
}
