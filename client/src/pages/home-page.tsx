import { CheckCircle2, RefreshCw, Server, TriangleAlert, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useApiHealth } from '@/hooks/use-api-health'

function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat('en-ET', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'Africa/Addis_Ababa',
  }).format(new Date(value))
}

export function HomePage() {
  const { state, refresh } = useApiHealth()
  const isReady = state.status === 'ready'

  return (
    <div className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] bg-[radial-gradient(circle_at_top_right,var(--color-accent),transparent_45%)] opacity-70"
        aria-hidden="true"
      />

      <section className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:px-8 lg:py-24">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Version 1 · Account access
          </p>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            The right materials.
            <span className="block text-primary">The right suppliers.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            A construction material marketplace built around verified suppliers, transparent pricing,
            practical delivery estimates, and explainable supplier recommendations.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link to="/register/buyer">Create buyer account</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/catalog">Browse materials</Link>
            </Button>
            <Button type="button" size="lg" variant="ghost" onClick={refresh}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Refresh API status
            </Button>
          </div>
        </div>

        <section
          aria-labelledby="system-status-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-xl shadow-black/5 sm:p-8"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                System status
              </p>
              <h2 id="system-status-heading" className="mt-1 text-xl font-semibold tracking-tight">
                {state.status === 'loading' && 'Checking the API…'}
                {isReady && 'API connection ready'}
                {state.status === 'error' && 'API is not reachable'}
              </h2>
            </div>
            <span
              className={
                isReady
                  ? 'flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600'
                  : state.status === 'error'
                    ? 'flex size-11 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive'
                    : 'flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground'
              }
            >
              {state.status === 'loading' && (
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
              )}
              {isReady && <CheckCircle2 className="size-5" aria-hidden="true" />}
              {state.status === 'error' && <TriangleAlert className="size-5" aria-hidden="true" />}
            </span>
          </div>

          <div className="mt-6 space-y-3 border-t border-border pt-6 text-sm">
            {state.status === 'ready' && (
              <>
                <StatusRow label="Service" value={state.health.service} />
                <StatusRow label="Version" value={state.health.version} />
                <StatusRow label="API time" value={formatTimestamp(state.health.timestamp)} />
              </>
            )}
            {state.status === 'error' && (
              <p className="rounded-lg bg-destructive/5 p-3 text-destructive">{state.message}</p>
            )}
            {state.status === 'loading' && (
              <p className="text-muted-foreground">Waiting for `GET /api/v1/health`.</p>
            )}
          </div>

          <div className="mt-6 flex items-center gap-2 rounded-lg bg-muted/70 px-3 py-2 font-mono text-xs text-muted-foreground">
            <Server className="size-3.5" aria-hidden="true" />
            /api/v1/health
          </div>
        </section>
      </section>

      <section id="foundation" className="border-t border-border/70 bg-card/60">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">
              Account access
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Secure account flows for buyers and suppliers
            </h2>
            <p className="mt-3 text-muted-foreground">
              Registration, simulated email verification, password reset, locked sessions, and
              role-aware authentication are now in place. Marketplace features are implemented in
              later phases.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <FoundationCard
              title="Buyer and supplier registration"
              description="Buyers activate through simulated email verification. Supplier accounts remain pending approval after verification."
            />
            <FoundationCard
              title="JWT sessions"
              description="Short-lived access tokens stay in memory. Refresh tokens use secure HttpOnly cookies with rotation and revocation."
            />
            <FoundationCard
              title="Simulated email"
              description="Verification and password-reset links are shown in the development demo interface instead of external SMTP."
            />
          </div>
        </div>
      </section>
    </div>
  )
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-all text-right font-medium">{value}</span>
    </div>
  )
}

function FoundationCard({ title, description }: { title: string; description: string }) {
  return (
    <article className="rounded-xl border border-border bg-card p-5">
      <h3 className="font-semibold tracking-tight">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
    </article>
  )
}
