import { HardHat } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'

export function AppShell() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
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

          <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            Phase 1 foundation
          </span>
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
