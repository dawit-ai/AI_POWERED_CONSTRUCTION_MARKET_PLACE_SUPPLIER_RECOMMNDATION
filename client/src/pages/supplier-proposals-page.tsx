import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField, TextAreaField } from '@/components/common/form-field'
import { Button } from '@/components/ui/button'
import {
  createProposal,
  listPublicCategories,
  listSupplierProposals,
  type Category,
  type MaterialProposal,
} from '@/features/catalog/catalog-api'
import { ApiError } from '@/lib/api'

export function SupplierProposalsPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [proposals, setProposals] = useState<MaterialProposal[]>([])
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    try {
      const [categoryResult, proposalResult] = await Promise.all([
        listPublicCategories(),
        listSupplierProposals(),
      ])
      setCategories(categoryResult.categories)
      setProposals(proposalResult.proposals)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load proposals.')
    }
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    setSubmitting(true)
    const formElement = event.currentTarget
    const form = new FormData(formElement)

    try {
      await createProposal({
        categoryId: String(form.get('categoryId') ?? ''),
        proposedName: String(form.get('proposedName') ?? ''),
        description: String(form.get('description') ?? ''),
        unit: String(form.get('unit') ?? ''),
        brand: String(form.get('brand') ?? ''),
        grade: String(form.get('grade') ?? ''),
      })
      formElement.reset()
      setMessage('Material proposal submitted for administrator review.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to submit proposal.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Supplier catalog</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Material proposals</h1>
      <p className="mt-2 text-muted-foreground">
        Propose a missing catalog material. An administrator must approve it before you can create an offer.
      </p>

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}
      {message && (
        <p className="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
          {message}
        </p>
      )}

      <form className="mt-6 grid gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm md:grid-cols-2" onSubmit={handleSubmit}>
        <div className="md:col-span-2">
          <label htmlFor="proposal-category" className="text-sm font-medium">Category</label>
          <select
            id="proposal-category"
            name="categoryId"
            className="mt-1 block h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            required
          >
            <option value="">Select a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </div>
        <FormField id="proposal-name" name="proposedName" label="Material name" required />
        <FormField id="proposal-unit" name="unit" label="Unit (bag, piece, m³, ton)" required />
        <FormField id="proposal-brand" name="brand" label="Brand (optional)" />
        <FormField id="proposal-grade" name="grade" label="Grade (optional)" />
        <div className="md:col-span-2">
          <TextAreaField id="proposal-description" name="description" label="Description (optional)" />
        </div>
        <div className="md:col-span-2">
          <Button type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit proposal'}</Button>
        </div>
      </form>

      <div className="mt-6 space-y-3">
        {proposals.length === 0 && (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            No material proposals submitted yet.
          </p>
        )}
        {proposals.map((proposal) => (
          <article key={proposal.id} className="rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold tracking-tight">{proposal.proposedName}</h2>
                <p className="text-sm text-muted-foreground">
                  {proposal.categoryName ?? 'Category'} · {proposal.unit}
                  {proposal.brand ? ` · ${proposal.brand}` : ''}
                  {proposal.grade ? ` · ${proposal.grade}` : ''}
                </p>
              </div>
              <span className="rounded-full bg-muted px-2 py-1 text-xs capitalize">{proposal.status}</span>
            </div>
            {proposal.rejectionReason && (
              <p className="mt-2 text-sm text-destructive">Rejection reason: {proposal.rejectionReason}</p>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
