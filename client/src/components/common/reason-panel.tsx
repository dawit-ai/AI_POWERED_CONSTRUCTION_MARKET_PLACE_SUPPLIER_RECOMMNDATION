import { useState } from 'react'
import { Button } from '@/components/ui/button'

interface ReasonPanelProps {
  title: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: (reason: string) => void | Promise<void>
}

export function ReasonPanel({ title, confirmLabel, onCancel, onConfirm }: ReasonPanelProps) {
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleConfirm() {
    if (reason.trim().length < 3) {
      return
    }
    setSubmitting(true)
    try {
      await onConfirm(reason.trim())
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="rounded-xl border border-border bg-muted/40 p-4">
      <p className="text-sm font-semibold">{title}</p>
      <textarea
        className="mt-3 min-h-20 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Enter a required reason"
        aria-label="Reason"
      />
      <div className="mt-3 flex gap-2">
        <Button
          type="button"
          size="sm"
          disabled={submitting || reason.trim().length < 3}
          onClick={() => void handleConfirm()}
        >
          {submitting ? 'Working…' : confirmLabel}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </section>
  )
}
