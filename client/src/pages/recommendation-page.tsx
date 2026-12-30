import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField } from '@/components/common/form-field'
import { Button } from '@/components/ui/button'
import { listAddresses, type Address } from '@/features/addresses/address-api'
import { listPublicMaterials, type Material } from '@/features/catalog/catalog-api'
import {
  getRecommendations,
  type RecommendationResponse,
  type RecommendationResult,
} from '@/features/recommendations/recommendation-api'
import { ApiError } from '@/lib/api'

export function RecommendationPage() {
  const [materials, setMaterials] = useState<Material[]>([])
  const [addresses, setAddresses] = useState<Address[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState<RecommendationResponse | null>(null)
  const [deliveryRequirement, setDeliveryRequirement] = useState<'asap' | 'today' | 'scheduled'>('asap')

  useEffect(() => {
    void Promise.all([listPublicMaterials(), listAddresses()])
      .then(([materialResult, addressResult]) => {
        setMaterials(materialResult.materials)
        setAddresses(addressResult.addresses)
      })
      .catch((caught: unknown) => {
        setError(caught instanceof ApiError ? caught.message : 'Unable to load recommendation inputs.')
      })
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setResponse(null)
    setLoading(true)
    const form = new FormData(event.currentTarget)
    const scheduledEnd = String(form.get('deliveryWindowEndAt') ?? '')

    try {
      const result = await getRecommendations({
        materialId: String(form.get('materialId') ?? ''),
        quantity: Number(form.get('quantity') ?? 0),
        addressId: String(form.get('addressId') ?? ''),
        deliveryRequirement,
        ...(deliveryRequirement === 'scheduled' && scheduledEnd
          ? { deliveryWindowEndAt: new Date(scheduledEnd).toISOString() }
          : {}),
      })
      setResponse(result)
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Unable to calculate supplier recommendations.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Buyer decision support</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Supplier recommendations</h1>
      <p className="mt-2 text-muted-foreground">
        Rank eligible suppliers by price, distance, availability, delivery time, and supplier rating.
      </p>

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}

      <form className="mt-6 grid gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm md:grid-cols-2" onSubmit={handleSubmit}>
        <div className="md:col-span-2">
          <label htmlFor="recommendation-material" className="text-sm font-medium">Material</label>
          <select
            id="recommendation-material"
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

        <FormField id="recommendation-quantity" name="quantity" label="Required quantity" type="number" step="0.001" min="0" required />

        <div>
          <label htmlFor="recommendation-address" className="text-sm font-medium">Delivery address</label>
          <select
            id="recommendation-address"
            name="addressId"
            className="mt-1 block h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            required
          >
            <option value="">Select a saved address</option>
            {addresses.map((address) => (
              <option key={address.id} value={address.id}>
                {address.label} — {address.addressDescription}
              </option>
            ))}
          </select>
          {addresses.length === 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              Add a delivery address first from <Link className="text-primary underline" to="/buyer/addresses">Addresses</Link>.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="recommendation-requirement" className="text-sm font-medium">Delivery requirement</label>
          <select
            id="recommendation-requirement"
            className="mt-1 block h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            value={deliveryRequirement}
            onChange={(event) => setDeliveryRequirement(event.target.value as 'asap' | 'today' | 'scheduled')}
          >
            <option value="asap">ASAP</option>
            <option value="today">Today</option>
            <option value="scheduled">Specific date / window</option>
          </select>
        </div>

        {deliveryRequirement === 'scheduled' && (
          <div className="md:col-span-2">
            <FormField id="recommendation-window-end" name="deliveryWindowEndAt" label="Delivery window end" type="datetime-local" required />
          </div>
        )}

        <div className="md:col-span-2">
          <Button type="submit" disabled={loading || addresses.length === 0}>
            {loading ? 'Calculating…' : 'Find suppliers'}
          </Button>
        </div>
      </form>

      {response?.notice && (
        <p className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-800">
          {response.notice}
        </p>
      )}

      {response && (
        <div className="mt-8 space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Eligible suppliers for {response.materialName} ({response.eligibleCount})
          </h2>
          {response.results.length === 0 && (
            <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
              No suppliers meet the current quantity and delivery requirements.
            </p>
          )}
          {response.results.map((result) => (
            <RecommendationCard key={result.offerId} result={result} />
          ))}
        </div>
      )}
    </section>
  )
}

function RecommendationCard({ result }: { result: RecommendationResult }) {
  const sourceLabel =
    result.delivery.source === 'openrouteservice'
      ? 'OpenRouteService road route'
      : result.delivery.source === 'fallback'
        ? 'Approximate fallback estimate'
        : 'Temporary test estimate'

  return (
    <article className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold tracking-tight">{result.businessName}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {result.rating.average === null
              ? 'No ratings yet'
              : `${result.rating.average.toFixed(1)} stars from ${result.rating.reviewCount} reviews`}
          </p>
        </div>
        <div className="rounded-xl bg-primary/10 px-4 py-2 text-right">
          <p className="text-xs uppercase tracking-wide text-primary">Overall score</p>
          <p className="text-2xl font-semibold text-primary">{result.overallScore.toFixed(2)}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <FactorCard label="Price (30%)" score={result.price.score} detail={`Total ${result.price.totalCost.toFixed(2)}`} />
        <FactorCard label="Distance (20%)" score={result.distance.score} detail={`${result.distance.distanceKm.toFixed(2)} km straight-line`} />
        <FactorCard label="Availability (20%)" score={result.availability.score} detail={`${result.availability.stockQuantity} in stock`} />
        <FactorCard label="Delivery (15%)" score={result.delivery.score} detail={`${result.delivery.totalMinutes} min · ${sourceLabel}`} />
        <FactorCard label="Rating (15%)" score={result.rating.score} detail={result.rating.display} />
      </div>

      <details className="mt-4 rounded-lg bg-muted/50 p-3 text-sm">
        <summary className="cursor-pointer font-medium">Why this supplier ranked here</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          {result.explanation.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>
    </article>
  )
}

function FactorCard({ label, score, detail }: { label: string; score: number; detail: string }) {
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{score.toFixed(2)}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  )
}
