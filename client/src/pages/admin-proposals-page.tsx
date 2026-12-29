import { useCallback, useEffect, useState } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { ReasonPanel } from '@/components/common/reason-panel'
import { Button } from '@/components/ui/button'
import { AdminNav } from '@/features/admin/admin-nav'
import {
  approveProposal,
  listAdminProposals,
  rejectProposal,
  type MaterialProposal,
} from '@/features/catalog/catalog-api'
import { ApiError } from '@/lib/api'

type StatusFilter = '' | 'pending' | 'approved' | 'rejected'

export function AdminProposalsPage() {
  const [status, setStatus] = useState<StatusFilter>('pending')
  const [proposals, setProposals] = useState<MaterialProposal[]>([])
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [rejecting, setRejecting] = useState<MaterialProposal | null>(null)

  const load = useCallback(async () => {
    try {
      const result = await listAdminProposals(status || undefined)
      setProposals(result.proposals)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load proposals.')
    }
  }, [status])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  async function approve(proposal: MaterialProposal) {
    setError(null)
    setMessage(null)
    try {
      await approveProposal(proposal.id)
      setMessage('Proposal approved and material created.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to approve proposal.')
    }
  }

  async function reject(reason: string) {
    if (!rejecting) return
    setError(null)
    setMessage(null)
    try {
      await rejectProposal(rejecting.id, reason)
      setRejecting(null)
      setMessage('Proposal rejected.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to reject proposal.')
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Administration</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Material proposals</h1>
      <p className="mt-2 text-muted-foreground">
        Approve supplier proposals to add new materials to the master catalog, or reject with a reason.
      </p>

      <AdminNav />

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="proposal-status-filter" className="text-sm font-medium">Status</label>
          <select
            id="proposal-status-filter"
            className="mt-1 block h-10 rounded-lg border border-input bg-background px-3 text-sm"
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All</option>
          </select>
        </div>
        <Button type="button" variant="outline" onClick={() => void load()}>Refresh</Button>
      </div>

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}
      {message && (
        <p className="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
          {message}
        </p>
      )}

      {rejecting && (
        <div className="mt-4">
          <ReasonPanel
            title={`Reject ${rejecting.proposedName}`}
            confirmLabel="Reject proposal"
            onCancel={() => setRejecting(null)}
            onConfirm={reject}
          />
        </div>
      )}

      <div className="mt-6 space-y-3">
        {proposals.length === 0 && (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            No material proposals match this filter.
          </p>
        )}
        {proposals.map((proposal) => (
          <article key={proposal.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">{proposal.proposedName}</h2>
                <p className="text-sm text-muted-foreground">
                  {proposal.supplierBusinessName ?? 'Supplier'} · {proposal.supplierEmail}
                </p>
                <p className="mt-1 text-sm">
                  {proposal.categoryName ?? 'Category'} · {proposal.unit}
                  {proposal.brand ? ` · ${proposal.brand}` : ''}
                  {proposal.grade ? ` · ${proposal.grade}` : ''}
                </p>
                {proposal.description && (
                  <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{proposal.description}</p>
                )}
                {proposal.rejectionReason && (
                  <p className="mt-2 text-sm text-destructive">Rejection: {proposal.rejectionReason}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-muted px-2 py-1 text-xs capitalize">{proposal.status}</span>
                {proposal.status === 'pending' && (
                  <>
                    <Button type="button" size="sm" onClick={() => void approve(proposal)}>Approve</Button>
                    <Button type="button" size="sm" variant="destructive" onClick={() => setRejecting(proposal)}>
                      Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
