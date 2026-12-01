'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import B from '@/styles/theme'
import {
  outreachService,
  type OutreachContact,
  type OutreachSequence,
  type OutreachTask,
  type OutreachTouchpoint,
} from '@/services/outreach.service'

const RESPONSE_CATEGORIES = [
  'interested',
  'send_information',
  'not_interested',
  'competitor_incumbency',
  'price_objection',
  'wrong_person',
  'not_now',
  'ooo',
  'question',
  'complaint',
  'other',
] as const

type AfterReply = 'none' | 'stop' | 'advance'

function errMsg(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback
}

export default function OutreachProspectDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const id = params.id
  const [data, setData] = useState<
    (OutreachContact & { touchpoints: OutreachTouchpoint[]; openTasks: OutreachTask[] }) | null
  >(null)
  const [sequences, setSequences] = useState<OutreachSequence[]>([])
  const [sequenceId, setSequenceId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [replyCategory, setReplyCategory] = useState<string>('interested')
  const [replySummary, setReplySummary] = useState('')
  const [afterReply, setAfterReply] = useState<AfterReply>('none')

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await outreachService.getContact(id)
      setData(res)
    } catch (err) {
      setError(errMsg(err, 'Failed to load'))
      setData(null)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    void outreachService
      .listSequences()
      .then((seqs) => {
        setSequences(seqs)
        setSequenceId((current) => {
          if (current) return current
          const cold = seqs.find((s) => s.code === 'cold_e') || seqs[0]
          return cold?.id || ''
        })
      })
      .catch(() => {
        /* sequence picker optional until loaded */
      })
  }, [])

  const run = async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true)
    setError(null)
    setOkMsg(null)
    try {
      await fn()
      if (success) setOkMsg(success)
      await load()
    } catch (err) {
      setError(errMsg(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  const logReply = async () => {
    if (!data) return
    setBusy(true)
    setError(null)
    setOkMsg(null)
    try {
      await outreachService.createTouchpoint({
        contactId: data.id,
        firmId: data.firmId,
        channel: 'email_manual',
        direction: 'inbound',
        eventType: 'replied',
        responseCategory: replyCategory,
        summary: replySummary.trim() || `Reply: ${replyCategory}`,
        sequenceId: data.currentSequenceId || undefined,
        stepNumber: data.currentStep ?? undefined,
      })
      if (afterReply === 'stop') {
        await outreachService.stopSequence(id, `Stopped after reply (${replyCategory})`)
      } else if (afterReply === 'advance') {
        await outreachService.advanceStep(id)
      }
      setReplySummary('')
      setOkMsg('Reply logged')
      await load()
    } catch (err) {
      setError(errMsg(err, 'Could not log reply'))
    } finally {
      setBusy(false)
    }
  }

  if (!data && !error) {
    return <div style={{ padding: 32, color: B.muted }}>Loading…</div>
  }

  const checklist = data
    ? [
        { ok: true, label: 'Prospect created' },
        { ok: Boolean(data.currentSequenceId), label: 'Cold/trial sequence assigned' },
        { ok: !data.sendHeld && Boolean(data.currentSequenceId), label: 'Send hold released' },
        {
          ok: (data.touchpoints || []).some((t) => t.eventType === 'replied'),
          label: 'Reply logged (when they answer)',
        },
      ]
    : []

  return (
    <div style={{ padding: '28px 32px', maxWidth: 960 }}>
      <button
        type="button"
        onClick={() => router.push('/admin/outreach/prospects')}
        style={{
          border: 'none',
          background: 'transparent',
          color: B.primaryBtn,
          cursor: 'pointer',
          marginBottom: 12,
          padding: 0,
        }}
      >
        ← Back to prospects
      </button>

      {error && (
        <p
          style={{
            color: B.redText,
            background: '#fff5f5',
            border: `1px solid ${B.redText}`,
            borderRadius: 8,
            padding: '10px 12px',
          }}
        >
          {error}
        </p>
      )}
      {okMsg && (
        <p style={{ color: '#166534', marginBottom: 12, fontSize: 14 }}>{okMsg}</p>
      )}

      {data && (
        <>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 8px', color: B.text }}>
            {data.email}
          </h1>
          <p style={{ margin: '0 0 16px', color: B.muted, fontSize: 14 }}>
            {[data.firstName, data.lastName].filter(Boolean).join(' ') || 'No name'} ·{' '}
            {data.firm?.name || 'No firm'} · status {data.status} · held{' '}
            {data.sendHeld ? 'yes' : 'no'}
            {data.doNotContact ? ' · DNC' : ''}
            {data.currentSequenceId
              ? ` · sequence step ${data.currentStep ?? '—'}`
              : ' · no sequence'}
          </p>

          <div
            style={{
              border: `1px solid ${B.border}`,
              borderRadius: 12,
              background: B.surface,
              padding: 14,
              marginBottom: 20,
              fontSize: 13,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Operator flow</div>
            <ol style={{ margin: 0, paddingLeft: 18 }}>
              {checklist.map((c) => (
                <li key={c.label} style={{ marginBottom: 4, color: c.ok ? '#166534' : B.muted }}>
                  {c.ok ? '✓' : '○'} {c.label}
                </li>
              ))}
            </ol>
          </div>

          <div
            style={{
              border: `1px solid ${B.border}`,
              borderRadius: 12,
              background: '#fff',
              padding: 14,
              marginBottom: 16,
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <select
              value={sequenceId}
              onChange={(e) => setSequenceId(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${B.border}` }}
            >
              {sequences.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={
                busy || !sequenceId || data.currentSequenceId === sequenceId
              }
              title={
                data.currentSequenceId === sequenceId
                  ? 'Already on this sequence'
                  : undefined
              }
              onClick={() =>
                run(
                  () => outreachService.assignSequence(id, { sequenceId }),
                  'Sequence assigned (send still held)',
                )
              }
              style={btnStyle(B, false, data.currentSequenceId === sequenceId)}
            >
              {data.currentSequenceId === sequenceId
                ? 'Already on this sequence'
                : 'Assign sequence'}
            </button>
            <button
              type="button"
              disabled={busy || !data.sendHeld}
              onClick={() =>
                run(() => outreachService.releaseContact(id), 'Send hold released')
              }
              style={btnStyle(B)}
            >
              Release send hold
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => outreachService.advanceStep(id), 'Step advanced')}
              style={btnStyle(B)}
            >
              Advance sequence step
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(
                  () => outreachService.stopSequence(id, 'Stopped from admin'),
                  'Sequence stopped',
                )
              }
              style={btnStyle(B, true)}
            >
              Stop sequence
            </button>
          </div>

          <div
            style={{
              border: `1px solid ${B.border}`,
              borderRadius: 12,
              background: '#fff',
              padding: 14,
              marginBottom: 24,
            }}
          >
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>Log reply</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <select
                value={replyCategory}
                onChange={(e) => setReplyCategory(e.target.value)}
                style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${B.border}` }}
              >
                {RESPONSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={afterReply}
                onChange={(e) => setAfterReply(e.target.value as AfterReply)}
                style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${B.border}` }}
              >
                <option value="none">Keep sequence</option>
                <option value="stop">Then stop sequence</option>
                <option value="advance">Then advance step</option>
              </select>
            </div>
            <textarea
              value={replySummary}
              onChange={(e) => setReplySummary(e.target.value)}
              placeholder="Short note (optional)"
              rows={2}
              style={{
                width: '100%',
                padding: 10,
                borderRadius: 8,
                border: `1px solid ${B.border}`,
                marginBottom: 10,
                resize: 'vertical',
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void logReply()}
              style={btnStyle(B)}
            >
              Save reply
            </button>
          </div>

          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>Timeline</h2>
          <div
            style={{
              border: `1px solid ${B.border}`,
              borderRadius: 12,
              background: '#fff',
              marginBottom: 24,
            }}
          >
            {(data.touchpoints || []).length === 0 && (
              <p style={{ padding: 16, color: B.muted, margin: 0 }}>No touchpoints yet.</p>
            )}
            {(data.touchpoints || []).map((t) => (
              <div
                key={t.id}
                style={{
                  padding: '12px 14px',
                  borderBottom: `1px solid ${B.border}`,
                  fontSize: 13,
                }}
              >
                <div style={{ fontWeight: 600, color: B.text }}>
                  {t.eventType} · {t.channel} · {t.direction}
                  {t.responseCategory ? ` · ${t.responseCategory}` : ''}
                </div>
                <div style={{ color: B.muted, marginTop: 4 }}>
                  {new Date(t.occurredAt).toLocaleString('en-GB')}
                  {t.summary ? ` — ${t.summary}` : ''}
                </div>
              </div>
            ))}
          </div>

          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>Open tasks</h2>
          {(data.openTasks || []).length === 0 ? (
            <p style={{ color: B.muted, fontSize: 14 }}>None</p>
          ) : (
            <ul style={{ paddingLeft: 18 }}>
              {data.openTasks.map((t) => (
                <li key={t.id} style={{ marginBottom: 6, fontSize: 14 }}>
                  {t.type} due {new Date(t.dueAt).toLocaleString('en-GB')} (p{t.priority})
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function btnStyle(
  B: typeof import('@/styles/theme').default,
  ghost = false,
  muted = false,
) {
  return {
    padding: '8px 12px',
    borderRadius: 8,
    border: ghost || muted ? `1px solid ${B.border}` : 'none',
    background: muted ? B.surface : ghost ? '#fff' : B.primaryBtn,
    color: muted || ghost ? B.text : '#fff',
    fontWeight: 600,
    cursor: muted ? 'default' : 'pointer',
    fontSize: 13,
    opacity: muted ? 0.85 : 1,
  } as const
}
