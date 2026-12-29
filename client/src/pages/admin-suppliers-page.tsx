import { useCallback, useEffect, useState } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { ReasonPanel } from '@/components/common/reason-panel'
import { Button } from '@/components/ui/button'
import { AdminNav } from '@/features/admin/admin-nav'
import {
  approveSupplier,
  fetchSupplierLicense,
  grantFulfillmentAccess,
  listSuppliers,
  rejectSupplier,
  revokeFulfillmentAccess,
  type AdminSupplier,
} from '@/features/profile/profile-api'
import { ApiError } from '@/lib/api'

type SupplierStatus = 'pending' | 'approved' | 'rejected'
type PendingAction =
  | { type: 'reject' | 'grant' | 'revoke'; supplier: AdminSupplier; title: string; confirmLabel: string }
  | null

export function AdminSuppliersPage() {
  const [status, setStatus] = useState<SupplierStatus | ''>('pending')
  const [suppliers, setSuppliers] = useState<AdminSupplier[]>([])
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<PendingAction>(null)
  const [licensePreview, setLicensePreview] = useState<{ url: string; mimeType: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const result = await listSuppliers(status || undefined)
      setSuppliers(result.suppliers)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load suppliers.')
    }
  }, [status])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  async function approve(supplier: AdminSupplier) {
    setError(null)
    setMessage(null)
    try {
      await approveSupplier(supplier.profile.userId)
      setMessage(`${supplier.profile.businessName} approved.`)
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to approve supplier.')
    }
  }

  async function viewLicense(supplier: AdminSupplier) {
    setError(null)
    try {
      const blob = await fetchSupplierLicense(supplier.profile.userId)
      const url = URL.createObjectURL(blob)
      setLicensePreview({ url, mimeType: blob.type })
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load license.')
    }
  }

  function closePreview() {
    if (licensePreview) {
      URL.revokeObjectURL(licensePreview.url)
    }
    setLicensePreview(null)
  }

  async function runReasonAction(reason: string) {
    if (!pendingAction) {
      return
    }
    setError(null)
    setMessage(null)
    const id = pendingAction.supplier.profile.userId
    try {
      if (pendingAction.type === 'reject') {
        await rejectSupplier(id, reason)
      } else if (pendingAction.type === 'grant') {
        await grantFulfillmentAccess(id, reason)
      } else {
        await revokeFulfillmentAccess(id, reason)
      }
      setPendingAction(null)
      setMessage('Supplier action completed.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to complete the action.')
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Administration</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Supplier approvals</h1>
      <p className="mt-2 text-muted-foreground">
        Review business licenses, approve or reject applications, and manage fulfillment-only access.
      </p>

      <AdminNav />

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="supplier-status-filter" className="text-sm font-medium">
            Application status
          </label>
          <select
            id="supplier-status-filter"
            className="mt-1 block h-10 rounded-lg border border-input bg-background px-3 text-sm"
            value={status}
            onChange={(event) => setStatus(event.target.value as SupplierStatus | '')}
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All</option>
          </select>
        </div>
        <Button type="button" variant="outline" onClick={() => void load()}>
          Refresh
        </Button>
      </div>

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}
      {message && (
        <p className="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
          {message}
        </p>
      )}

      {pendingAction && (
        <div className="mt-4">
          <ReasonPanel
            title={pendingAction.title}
            confirmLabel={pendingAction.confirmLabel}
            onCancel={() => setPendingAction(null)}
            onConfirm={runReasonAction}
          />
        </div>
      )}

      {licensePreview && (
        <div className="mt-4 rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold">Business license preview</p>
            <Button type="button" size="sm" variant="outline" onClick={closePreview}>
              Close preview
            </Button>
          </div>
          {licensePreview.mimeType.startsWith('image/') ? (
            <img src={licensePreview.url} alt="Business license" className="max-h-[32rem] w-full rounded-lg object-contain" />
          ) : (
            <iframe title="Business license" src={licensePreview.url} className="h-[32rem] w-full rounded-lg border" />
          )}
        </div>
      )}

      <div className="mt-6 space-y-4">
        {suppliers.length === 0 && (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            No suppliers found for this filter.
          </p>
        )}

        {suppliers.map((supplier) => {
          const id = supplier.profile.userId
          return (
            <article key={id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">{supplier.profile.businessName}</h2>
                  <p className="text-sm text-muted-foreground">
                    {supplier.profile.ownerName} · {supplier.email}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-muted px-2 py-1">Approval: {supplier.profile.approvalStatus}</span>
                    <span className="rounded-full bg-muted px-2 py-1">Account: {supplier.accountStatus}</span>
                    <span className="rounded-full bg-muted px-2 py-1">
                      License: {supplier.currentLicense?.validationStatus ?? 'missing'}
                    </span>
                    {supplier.activeFulfillmentGrant && (
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-primary">
                        Fulfillment access until {new Date(supplier.activeFulfillmentGrant.expiresAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {supplier.profile.rejectionReason && (
                    <p className="mt-2 text-sm text-destructive">Rejection: {supplier.profile.rejectionReason}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {supplier.currentLicense && (
                    <Button type="button" size="sm" variant="outline" onClick={() => void viewLicense(supplier)}>
                      View license
                    </Button>
                  )}
                  <Button type="button" size="sm" onClick={() => void approve(supplier)}>
                    Approve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      setPendingAction({
                        type: 'reject',
                        supplier,
                        title: `Reject ${supplier.profile.businessName}`,
                        confirmLabel: 'Reject application',
                      })
                    }
                  >
                    Reject
                  </Button>
                  {supplier.activeFulfillmentGrant ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPendingAction({
                          type: 'revoke',
                          supplier,
                          title: `Revoke fulfillment access for ${supplier.profile.businessName}`,
                          confirmLabel: 'Revoke access',
                        })
                      }
                    >
                      Revoke fulfillment access
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPendingAction({
                          type: 'grant',
                          supplier,
                          title: `Grant 7-day fulfillment access for ${supplier.profile.businessName}`,
                          confirmLabel: 'Grant access',
                        })
                      }
                    >
                      Grant fulfillment access
                    </Button>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
