import { useCallback, useEffect, useState } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { Button } from '@/components/ui/button'
import {
  listPublicCategories,
  listPublicMaterials,
  listPublicOffers,
  type Category,
  type Material,
  type PublicOffer,
} from '@/features/catalog/catalog-api'
import { ApiError } from '@/lib/api'

export function CatalogPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [offers, setOffers] = useState<PublicOffer[]>([])
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null)
  const [offersLoading, setOffersLoading] = useState(false)

  const loadMaterials = useCallback(async () => {
    try {
      const result = await listPublicMaterials({
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(categoryId ? { categoryId } : {}),
      })
      setMaterials(result.materials)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load materials.')
    }
  }, [search, categoryId])

  useEffect(() => {
    void listPublicCategories()
      .then((result) => setCategories(result.categories))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void loadMaterials()
  }, [loadMaterials])

  async function viewOffers(material: Material) {
    setSelectedMaterial(material)
    setOffers([])
    setOffersLoading(true)
    setError(null)
    try {
      const result = await listPublicOffers(material.id)
      setOffers(result.offers)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load supplier offers.')
    } finally {
      setOffersLoading(false)
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Marketplace catalog</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Construction materials</h1>
      <p className="mt-2 text-muted-foreground">
        Browse approved catalog materials and compare active supplier offers.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input
          className="h-10 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
          placeholder="Search materials"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search materials"
        />
        <select
          className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
        <Button type="button" variant="outline" onClick={() => void loadMaterials()}>Search</Button>
      </div>

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {materials.map((material) => (
          <article key={material.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {material.imageUrl ? (
              <img src={material.imageUrl} alt={material.name} className="h-40 w-full object-cover" />
            ) : (
              <div className="flex h-40 items-center justify-center bg-muted text-sm text-muted-foreground">
                No catalog image
              </div>
            )}
            <div className="p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {material.categoryName ?? 'Uncategorized'}
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight">{material.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {[material.brand, material.grade].filter(Boolean).join(' · ') || 'Standard material'}
              </p>
              <p className="mt-2 text-sm">Unit: {material.unit}</p>
              <Button type="button" size="sm" className="mt-4" onClick={() => void viewOffers(material)}>
                View supplier offers
              </Button>
            </div>
          </article>
        ))}
      </div>

      {materials.length === 0 && (
        <p className="mt-6 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No materials match your search.
        </p>
      )}

      {selectedMaterial && (
        <section className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Supplier offers</p>
              <h2 className="text-xl font-semibold tracking-tight">{selectedMaterial.name}</h2>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => setSelectedMaterial(null)}>
              Close offers
            </Button>
          </div>

          {offersLoading && <p className="mt-4 text-sm text-muted-foreground">Loading offers…</p>}
          {!offersLoading && offers.length === 0 && (
            <p className="mt-4 text-sm text-muted-foreground">No active supplier offers for this material.</p>
          )}
          {!offersLoading && offers.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Supplier</th>
                    <th className="px-3 py-2">Unit price</th>
                    <th className="px-3 py-2">Stock</th>
                    <th className="px-3 py-2">Preparation</th>
                    <th className="px-3 py-2">Delivery fee</th>
                  </tr>
                </thead>
                <tbody>
                  {offers.map((offer) => (
                    <tr key={offer.offerId} className="border-b border-border last:border-b-0">
                      <td className="px-3 py-2 font-medium">{offer.businessName}</td>
                      <td className="px-3 py-2">{offer.unitPrice.toFixed(2)}</td>
                      <td className="px-3 py-2">{offer.stockQuantity}</td>
                      <td className="px-3 py-2">{offer.preparationMinutes} min</td>
                      <td className="px-3 py-2">{offer.deliveryFee.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </section>
  )
}
