import { ExternalLink, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { SimulatedEmail } from '@/features/auth/auth-api'

export function SimulatedEmailNotice({ email }: { email: SimulatedEmail }) {
  return (
    <section
      aria-label="Simulated email"
      className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Mail className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">Simulated email</p>
          <p className="mt-1 text-muted-foreground">{email.subject}</p>
          <p className="mt-1 break-all text-xs text-muted-foreground">To: {email.to}</p>
          <Button asChild size="sm" className="mt-3">
            <a href={email.link}>
              Open simulated link
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </Button>
        </div>
      </div>
    </section>
  )
}
