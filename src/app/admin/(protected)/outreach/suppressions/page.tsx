'use client'

import { useCallback, useEffect, useState } from 'react'
import B from '@/styles/theme'
import {
  outreachService,
  type OutreachSuppression,
  type PageResult,
} from '@/services/outreach.service'

const REASONS = [
  'competitor',
  'research',
  'unsubscribe',
  'requested_removal',
  'hard_bounce',
  'complaint',
  'existing_customer',
  'legal',
  'lane_b',
  'other',
] as const

function errMsg(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback
}

export default function OutreachSuppressionsPage() {
  const [data, setData] = useState<PageResult<OutreachSuppression> | null>(null)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState<'' | 'email' | 'domain'>('')
  const [value, setValue] = useState('')
  const [valueType, setValueType] = useState<'email' | 'domain'>('domain')
  const [reason, setReason] = useState('competitor')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editReason, setEditReason] = useState('competitor')
  const [editNotes, setEditNotes] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await outreachService.listSuppressions({
        limit: 100,
        search: search.trim() || undefined,
        valueType: filterType || undefined,
      })
      setData(res)
    } catch (err) {
      setError(errMsg(err, 'Failed to load'))
    } finally {
      setLoading(false)
    }
  }, [search, filterType])

  useEffect(() => {
    void load()
  }, [load])

  const add = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const trimmed = value.trim().toLowerCase()
    if (!trimmed) {
      setError('Enter an email or domain to suppress.')
      return
    }
    if (valueType === 'email' && !trimmed.includes('@')) {
      setError('Email suppressions need a full email address.')
      return
    }
    if (valueType === 'domain' && trimmed.includes('@')) {
      setError('For domains, enter example.com (not an email).')
      return
    }
    setError(null)
    setOkMsg(null)
    try {
      await outreachService.createSuppression({
        value: trimmed,
        valueType,
        reason,
        notes: notes.trim() || undefined,
      })
      setValue('')
      setNotes('')
      setOkMsg(`Added ${valueType} suppression: ${trimmed}`)
      await load()
    } catch (err) {
      setError(errMsg(err, 'Add failed'))
    }
  }

  const saveEdit = async (id: string) => {
    setError(null)
    try {
      await outreachService.updateSuppression(id, {
        reason: editReason,
        notes: editNotes.trim() || undefined,
      })
      setEditingId(null)
      setOkMsg('Suppression updated')
      await load()
    } catch (err) {
      setError(errMsg(err, 'Update failed'))
    }
  }

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1000 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 6px', color: B.text }}>
        Suppressions
      </h1>
      <p style={{ margin: '0 0 16px', fontSize: 14, color: B.muted }}>
        Block cold release to emails or domains (competitors, research signups like jill123-style
        domains, unsubscribes). Suppressed contacts cannot be released and show a clear reason in
        the prospect timeline.
      </p>

      <form
        onSubmit={add}
        style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          marginBottom: 12,
          alignItems: 'center',
        }}
      >
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="email or domain"
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: `1px solid ${B.border}`,
            minWidth: 200,
          }}
        />
        <select
          value={valueType}
          onChange={(e) => setValueType(e.target.value as 'email' | 'domain')}
          style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${B.border}` }}
        >
          <option value="domain">Domain</option>
          <option value="email">Email</option>
        </select>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${B.border}` }}
        >
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (optional)"
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: `1px solid ${B.border}`,
            minWidth: 160,
          }}
        />
        <button
          type="submit"
          style={{
            padding: '8px 14px',
            borderRadius: 8,
            border: 'none',
            background: B.primaryBtn,
            color: '#fff',
            fontWeight: 600,
          }}
        >
          Add
        </button>
      </form>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by value"
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: `1px solid ${B.border}`,
            minWidth: 180,
          }}
        />
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as '' | 'email' | 'domain')}
          style={{ padding: '8px 12px', borderRadius: 8, border: `1px solid ${B.border}` }}
        >
          <option value="">All types</option>
          <option value="domain">Domains</option>
          <option value="email">Emails</option>
        </select>
        <button
          type="button"
          onClick={() => void load()}
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: `1px solid ${B.border}`,
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          Refresh
        </button>
      </div>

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
      {okMsg && <p style={{ color: '#166534', fontSize: 14 }}>{okMsg}</p>}
      {loading && <p style={{ color: B.muted }}>Loading…</p>}

      {!loading && (
        <div
          style={{
            border: `1px solid ${B.border}`,
            borderRadius: 12,
            overflow: 'hidden',
            background: '#fff',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: B.surface, textAlign: 'left' }}>
                <th style={{ padding: '10px 12px' }}>Value</th>
                <th style={{ padding: '10px 12px' }}>Type</th>
                <th style={{ padding: '10px 12px' }}>Reason</th>
                <th style={{ padding: '10px 12px' }}>Notes</th>
                <th style={{ padding: '10px 12px' }}>Added</th>
                <th style={{ padding: '10px 12px' }} />
              </tr>
            </thead>
            <tbody>
              {(data?.items || []).map((s) => (
                <tr key={s.id} style={{ borderTop: `1px solid ${B.border}` }}>
                  <td style={{ padding: '10px 12px', fontWeight: 600 }}>{s.value}</td>
                  <td style={{ padding: '10px 12px' }}>{s.valueType}</td>
                  <td style={{ padding: '10px 12px' }}>
                    {editingId === s.id ? (
                      <select
                        value={editReason}
                        onChange={(e) => setEditReason(e.target.value)}
                        style={{ padding: 6, borderRadius: 6, border: `1px solid ${B.border}` }}
                      >
                        {REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      s.reason
                    )}
                  </td>
                  <td style={{ padding: '10px 12px', maxWidth: 220 }}>
                    {editingId === s.id ? (
                      <input
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        style={{
                          width: '100%',
                          padding: 6,
                          borderRadius: 6,
                          border: `1px solid ${B.border}`,
                        }}
                      />
                    ) : (
                      s.notes || '—'
                    )}
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    {new Date(s.addedAt).toLocaleDateString('en-GB')}
                  </td>
                  <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                    {editingId === s.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void saveEdit(s.id)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: B.primaryBtn,
                            cursor: 'pointer',
                            marginRight: 8,
                          }}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: B.muted,
                            cursor: 'pointer',
                          }}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(s.id)
                            setEditReason(s.reason)
                            setEditNotes(s.notes || '')
                          }}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: B.primaryBtn,
                            cursor: 'pointer',
                            marginRight: 8,
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await outreachService.deleteSuppression(s.id)
                              setOkMsg(`Removed ${s.value}`)
                              await load()
                            } catch (err) {
                              setError(errMsg(err, 'Remove failed'))
                            }
                          }}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: B.redText,
                            cursor: 'pointer',
                          }}
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {(data?.items || []).length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: 24, color: B.muted }}>
                    No suppressions yet. Add a competitor or research domain (for example a test
                    domain) so cold release stays blocked for those contacts.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
