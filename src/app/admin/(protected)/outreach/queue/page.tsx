'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import B from '@/styles/theme'
import { outreachService, type OutreachTask } from '@/services/outreach.service'

function errMsg(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback
}

export default function OutreachQueuePage() {
  const router = useRouter()
  const [items, setItems] = useState<OutreachTask[]>([])
  const [asOf, setAsOf] = useState<string | null>(null)
  const [cutoff, setCutoff] = useState<string | null>(null)
  const [queueTz, setQueueTz] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [skipId, setSkipId] = useState<string | null>(null)
  const [skipReason, setSkipReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await outreachService.todayQueue()
      setItems(res.items ?? [])
      setAsOf(res.asOf ?? null)
      setCutoff(res.cutoff ?? null)
      setQueueTz(res.timeZone ?? null)
    } catch (err) {
      setError(errMsg(err, 'Failed to load queue'))
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const complete = async (id: string, status: 'done' | 'skipped', reason?: string) => {
    try {
      await outreachService.updateTask(id, {
        status,
        skipReason: status === 'skipped' ? reason || 'Skipped from queue' : undefined,
      })
      setSkipId(null)
      setSkipReason('')
      await load()
    } catch (err) {
      setError(errMsg(err, 'Update failed'))
    }
  }

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1000 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 6px', color: B.text }}>
        Today queue
      </h1>
      <p style={{ margin: '0 0 16px', fontSize: 14, color: B.muted }}>
        Open tasks due through end of today ({queueTz || 'Europe/London'}), with a short
        buffer so same-day demos still show across time zones. For replies, open the
        prospect and use Log reply.
        {asOf ? ` · as of ${new Date(asOf).toLocaleString('en-GB')}` : ''}
        {cutoff ? ` · includes due by ${new Date(cutoff).toLocaleString('en-GB')}` : ''}
      </p>

      {error && <p style={{ color: B.redText }}>{error}</p>}
      {loading && <p style={{ color: B.muted }}>Loading…</p>}

      {!loading && items.length === 0 && (
        <p style={{ color: B.muted }}>No open tasks due. Queue is clear.</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {items.map((t) => (
          <div
            key={t.id}
            style={{
              border: `1px solid ${B.border}`,
              borderRadius: 12,
              padding: 14,
              background: '#fff',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, color: B.text }}>
                  {t.type} · priority {t.priority}
                </div>
                <div style={{ fontSize: 13, color: B.muted, marginTop: 4 }}>
                  {t.contact?.email || t.contactId} · due{' '}
                  {new Date(t.dueAt).toLocaleString('en-GB')}
                </div>
                {t.suggestedTemplate && (
                  <div style={{ fontSize: 12, color: B.muted, marginTop: 4 }}>
                    Suggested: {t.suggestedTemplate.handbookCode} — {t.suggestedTemplate.name}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {t.contactId && (
                  <button
                    type="button"
                    onClick={() => router.push(`/admin/outreach/prospects/${t.contactId}`)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: `1px solid ${B.border}`,
                      background: '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    {t.type === 'reply' ? 'Log reply' : 'Open'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void complete(t.id, 'done')}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: 'none',
                    background: B.primaryBtn,
                    color: '#fff',
                    cursor: 'pointer',
                  }}
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSkipId(t.id)
                    setSkipReason('')
                  }}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: `1px solid ${B.border}`,
                    background: '#fff',
                    cursor: 'pointer',
                  }}
                >
                  Skip
                </button>
              </div>
            </div>
            {skipId === t.id && (
              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <input
                  value={skipReason}
                  onChange={(e) => setSkipReason(e.target.value)}
                  placeholder="Skip reason"
                  style={{
                    flex: 1,
                    minWidth: 180,
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: `1px solid ${B.border}`,
                  }}
                />
                <button
                  type="button"
                  onClick={() => void complete(t.id, 'skipped', skipReason.trim())}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: 'none',
                    background: B.primaryBtn,
                    color: '#fff',
                    cursor: 'pointer',
                  }}
                >
                  Confirm skip
                </button>
                <button
                  type="button"
                  onClick={() => setSkipId(null)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: `1px solid ${B.border}`,
                    background: '#fff',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
