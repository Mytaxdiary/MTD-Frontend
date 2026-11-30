'use client'

import { useCallback, useEffect, useState } from 'react'
import B from '@/styles/theme'
import { outreachService, type OutreachTemplate, type PageResult } from '@/services/outreach.service'

export default function OutreachTemplatesPage() {
  const [data, setData] = useState<PageResult<OutreachTemplate> | null>(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<OutreachTemplate | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await outreachService.listTemplates({
        limit: 100,
        search: query || undefined,
      })
      setData(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load templates')
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  const openTemplate = async (row: OutreachTemplate) => {
    setSelected(row)
    setDetailLoading(true)
    setError(null)
    try {
      const full = await outreachService.getTemplate(row.id)
      setSelected(full)
    } catch (err) {
      // List payload already includes body; keep row if detail fetch fails
      setError(err instanceof Error ? err.message : 'Could not refresh template detail')
    } finally {
      setDetailLoading(false)
    }
  }

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1100 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 6px', color: B.text }}>
        Outreach templates
      </h1>
      <p style={{ margin: '0 0 16px', fontSize: 14, color: B.muted }}>
        Handbook codes (E1, R5, S1, …). Click a row to view full subject and body.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          setQuery(search.trim())
        }}
        style={{ marginBottom: 16, display: 'flex', gap: 8 }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search code or name"
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: `1px solid ${B.border}`,
            minWidth: 220,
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
          Search
        </button>
      </form>

      {error && <p style={{ color: B.redText }}>{error}</p>}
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
                <th style={{ padding: '10px 12px' }}>Code</th>
                <th style={{ padding: '10px 12px' }}>Version</th>
                <th style={{ padding: '10px 12px' }}>Name</th>
                <th style={{ padding: '10px 12px' }}>Subject</th>
                <th style={{ padding: '10px 12px' }}>Link</th>
              </tr>
            </thead>
            <tbody>
              {(data?.items || []).map((t) => (
                <tr
                  key={t.id}
                  onClick={() => void openTemplate(t)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      void openTemplate(t)
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`Open template ${t.handbookCode}`}
                  style={{
                    borderTop: `1px solid ${B.border}`,
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = B.surface
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#fff'
                  }}
                >
                  <td style={{ padding: '10px 12px', fontWeight: 600 }}>{t.handbookCode}</td>
                  <td style={{ padding: '10px 12px' }}>{t.version}</td>
                  <td style={{ padding: '10px 12px' }}>{t.name}</td>
                  <td style={{ padding: '10px 12px' }}>{t.subject || '—'}</td>
                  <td style={{ padding: '10px 12px' }}>{t.linkAsset}</td>
                </tr>
              ))}
              {(data?.items || []).length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: 24, color: B.muted }}>
                    No templates. Run outreach seed SQL after migrations.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="template-detail-title"
          onClick={() => setSelected(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(720px, 100%)',
              maxHeight: '90vh',
              overflow: 'auto',
              background: '#fff',
              borderRadius: 12,
              border: `1px solid ${B.border}`,
              boxShadow: '0 16px 40px rgba(15, 23, 42, 0.18)',
              padding: 24,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div>
                <h2
                  id="template-detail-title"
                  style={{ margin: 0, fontSize: 18, fontWeight: 700, color: B.text }}
                >
                  {selected.handbookCode} · {selected.name}
                </h2>
                <p style={{ margin: '6px 0 0', fontSize: 13, color: B.muted }}>
                  v{selected.version} · {selected.channel} · link {selected.linkAsset}
                  {detailLoading ? ' · refreshing…' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: `1px solid ${B.border}`,
                  background: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>

            <div style={{ marginBottom: 16 }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: B.muted,
                  marginBottom: 6,
                  textTransform: 'uppercase',
                  letterSpacing: 0.4,
                }}
              >
                Subject
              </div>
              <p style={{ margin: 0, fontSize: 15, color: B.text, whiteSpace: 'pre-wrap' }}>
                {selected.subject?.trim() ? selected.subject : '— (no subject / LinkedIn note)'}
              </p>
            </div>

            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: B.muted,
                  marginBottom: 6,
                  textTransform: 'uppercase',
                  letterSpacing: 0.4,
                }}
              >
                Body
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: 14,
                  borderRadius: 8,
                  background: B.surface,
                  border: `1px solid ${B.border}`,
                  fontSize: 14,
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: 'inherit',
                  color: B.text,
                }}
              >
                {selected.body?.trim() ? selected.body : '(empty body)'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
