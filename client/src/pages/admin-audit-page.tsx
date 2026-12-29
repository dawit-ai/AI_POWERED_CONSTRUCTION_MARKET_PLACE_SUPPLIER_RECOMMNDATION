import { useEffect, useState } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { Button } from '@/components/ui/button'
import { AdminNav } from '@/features/admin/admin-nav'
import { listAuditLogs, type AuditLog } from '@/features/profile/profile-api'
import { ApiError } from '@/lib/api'

export function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const result = await listAuditLogs(1, 100)
      setLogs(result.logs)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load audit logs.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [])

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Administration</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Audit logs</h1>
      <p className="mt-2 text-muted-foreground">
        Every administrative action records the administrator, action, affected record, reason, and timestamp.
      </p>

      <AdminNav />

      <div className="mt-6">
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </Button>
      </div>

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}

      <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Reason</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b border-border last:border-b-0">
                <td className="px-4 py-3 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                <td className="px-4 py-3 font-mono text-xs">{log.action}</td>
                <td className="px-4 py-3">
                  <span className="text-muted-foreground">{log.entityType}:</span> {log.entityId}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{log.reason ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 && !loading && (
          <p className="px-4 py-6 text-sm text-muted-foreground">No audit records yet.</p>
        )}
      </div>
    </section>
  )
}
