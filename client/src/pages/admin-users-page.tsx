import { useCallback, useEffect, useState } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { ReasonPanel } from '@/components/common/reason-panel'
import { Button } from '@/components/ui/button'
import { AdminNav } from '@/features/admin/admin-nav'
import {
  deactivateUser,
  listUsers,
  reactivateUser,
  suspendUser,
  type AdminUser,
} from '@/features/profile/profile-api'
import { ApiError } from '@/lib/api'

type RoleFilter = '' | 'buyer' | 'supplier' | 'admin'
type StatusFilter = '' | 'pending_verification' | 'active' | 'suspended' | 'deactivated'
type PendingAction = {
  type: 'suspend' | 'reactivate' | 'deactivate'
  user: AdminUser
  title: string
  confirmLabel: string
} | null

export function AdminUsersPage() {
  const [role, setRole] = useState<RoleFilter>('')
  const [status, setStatus] = useState<StatusFilter>('')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<PendingAction>(null)

  const load = useCallback(async () => {
    try {
      const result = await listUsers({
        ...(role ? { role } : {}),
        ...(status ? { status } : {}),
      })
      setUsers(result.users)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load users.')
    }
  }, [role, status])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  async function runReasonAction(reason: string) {
    if (!pendingAction) {
      return
    }
    setError(null)
    setMessage(null)
    const id = pendingAction.user.id
    try {
      if (pendingAction.type === 'suspend') {
        await suspendUser(id, reason)
      } else if (pendingAction.type === 'reactivate') {
        await reactivateUser(id, reason)
      } else {
        await deactivateUser(id, reason)
      }
      setPendingAction(null)
      setMessage('User account updated.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to update the user account.')
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Administration</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">User accounts</h1>
      <p className="mt-2 text-muted-foreground">
        Suspend, reactivate, or deactivate buyer and supplier accounts. Administrator accounts are protected.
      </p>

      <AdminNav />

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="user-role-filter" className="text-sm font-medium">Role</label>
          <select
            id="user-role-filter"
            className="mt-1 block h-10 rounded-lg border border-input bg-background px-3 text-sm"
            value={role}
            onChange={(event) => setRole(event.target.value as RoleFilter)}
          >
            <option value="">All roles</option>
            <option value="buyer">Buyer</option>
            <option value="supplier">Supplier</option>
            <option value="admin">Administrator</option>
          </select>
        </div>
        <div>
          <label htmlFor="user-status-filter" className="text-sm font-medium">Account status</label>
          <select
            id="user-status-filter"
            className="mt-1 block h-10 rounded-lg border border-input bg-background px-3 text-sm"
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
          >
            <option value="">All statuses</option>
            <option value="pending_verification">Pending verification</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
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

      <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-border last:border-b-0">
                <td className="px-4 py-3 break-all">{user.email}</td>
                <td className="px-4 py-3 capitalize">{user.role}</td>
                <td className="px-4 py-3 capitalize">{user.accountStatus.replace('_', ' ')}</td>
                <td className="px-4 py-3">
                  {user.role === 'admin' ? (
                    <span className="text-xs text-muted-foreground">Protected</span>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {user.accountStatus === 'active' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setPendingAction({
                              type: 'suspend',
                              user,
                              title: `Suspend ${user.email}`,
                              confirmLabel: 'Suspend account',
                            })
                          }
                        >
                          Suspend
                        </Button>
                      )}
                      {user.accountStatus === 'suspended' && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            setPendingAction({
                              type: 'reactivate',
                              user,
                              title: `Reactivate ${user.email}`,
                              confirmLabel: 'Reactivate account',
                            })
                          }
                        >
                          Reactivate
                        </Button>
                      )}
                      {user.accountStatus !== 'deactivated' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setPendingAction({
                              type: 'deactivate',
                              user,
                              title: `Deactivate ${user.email}`,
                              confirmLabel: 'Deactivate account',
                            })
                          }
                        >
                          Deactivate
                        </Button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {users.length === 0 && (
          <p className="px-4 py-6 text-sm text-muted-foreground">No users match this filter.</p>
        )}
      </div>
    </section>
  )
}
