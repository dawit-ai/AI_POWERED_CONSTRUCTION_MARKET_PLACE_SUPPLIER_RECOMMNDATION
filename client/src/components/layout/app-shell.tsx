import { HardHat, LogOut, UserRound } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/use-auth'

export function AppShell() {
  const { status, user, logout } = useAuth()

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3" aria-label="Construction Marketplace home">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <HardHat className="size-5" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight sm:text-base">
                Construction Marketplace
              </span>
              <span className="hidden text-xs text-muted-foreground sm:block">
                Materials and supplier recommendations
              </span>
            </span>
          </Link>

          <nav className="flex items-center gap-2" aria-label="Account navigation">
            <Button asChild variant="ghost" size="sm">
              <Link to="/catalog">Catalog</Link>
            </Button>
            {status === 'authenticated' && user ? (
              <>
                <span className="hidden text-right text-xs leading-tight text-muted-foreground md:block">
                  <span className="block max-w-48 truncate font-medium text-foreground">
                    {user.email}
                  </span>
                  <span className="capitalize">{user.role}</span>
                </span>
                {user.role === 'buyer' && (
                  <>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/buyer/recommendations">Recommendations</Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/buyer/addresses">Addresses</Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/buyer/profile">Profile</Link>
                    </Button>
                  </>
                )}
                {user.role === 'supplier' && (
                  <>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/supplier/offers">Offers</Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/supplier/proposals">Proposals</Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/supplier/location">Location</Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/supplier/profile">Profile</Link>
                    </Button>
                  </>
                )}
                {user.role === 'admin' && (
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/admin/catalog">Admin</Link>
                  </Button>
                )}
                <Button asChild variant="ghost" size="sm">
                  <Link to="/account">
                    <UserRound className="size-4" aria-hidden="true" />
                    Account
                  </Link>
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => void logout()}>
                  <LogOut className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </>
            ) : status === 'loading' ? (
              <span className="text-xs text-muted-foreground">Checking session…</span>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/register/buyer">Create account</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border/70 bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>AI-Powered Construction Material Marketplace and Supplier Recommendation System</p>
          <p>Version 1 foundation</p>
        </div>
      </footer>
    </div>
  )
}
