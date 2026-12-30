import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/use-auth'

export function AccountPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return null
  }

  async function handleLogout() {
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Your account</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Account overview</h1>
      <p className="mt-2 text-muted-foreground">
        Phase 4 provides authenticated account access. Role-specific dashboards are implemented in
        later phases.
      </p>

      <div className="mt-8 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Email</dt>
            <dd className="mt-1 break-all text-sm font-medium">{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Role</dt>
            <dd className="mt-1 text-sm font-medium capitalize">{user.role}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Account status
            </dt>
            <dd className="mt-1 text-sm font-medium capitalize">{user.accountStatus.replace('_', ' ')}</dd>
          </div>
          {user.supplierApprovalStatus && (
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Supplier approval
              </dt>
              <dd className="mt-1 text-sm font-medium capitalize">{user.supplierApprovalStatus}</dd>
            </div>
          )}
        </dl>

        <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-6">
          {user.role === 'buyer' && (
            <>
              <Button asChild>
                <Link to="/buyer/profile">Open buyer profile</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/buyer/addresses">Delivery addresses</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/buyer/recommendations">Find suppliers</Link>
              </Button>
            </>
          )}
          {user.role === 'supplier' && (
            <>
              <Button asChild>
                <Link to="/supplier/profile">Open supplier profile</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/supplier/offers">Manage offers</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/supplier/proposals">Material proposals</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/supplier/location">Business location</Link>
              </Button>
            </>
          )}
          {user.role === 'admin' && (
            <>
              <Button asChild>
                <Link to="/admin/catalog">Master catalog</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/admin/proposals">Material proposals</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/admin/suppliers">Supplier approvals</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/admin/users">User accounts</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/admin/audit">Audit logs</Link>
              </Button>
            </>
          )}
          <Button type="button" variant="outline" onClick={() => void handleLogout()}>
            Sign out
          </Button>
        </div>
      </div>
    </section>
  )
}
