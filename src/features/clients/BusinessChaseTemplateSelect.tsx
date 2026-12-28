'use client'
import { useState } from 'react'
import B from '@/styles/theme'
import { clientsService } from '@/services/clients.service'
import type { ChaseTemplateRecord } from '@/services/chaseTemplates.service'

export default function BusinessChaseTemplateSelect({
  clientId,
  businessId,
  chaseTemplateId,
  templates,
  onChanged,
}: {
  clientId: string
  businessId: string
  chaseTemplateId?: string | null
  templates: ChaseTemplateRecord[]
  onChanged?: (businessId: string, chaseTemplateId: string | null) => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const value = chaseTemplateId ?? ''

  const handleChange = async (next: string) => {
    const nextId = next || null
    if (nextId === (chaseTemplateId ?? null) || saving) return
    setSaving(true)
    setError(null)
    try {
      const updated = await clientsService.assignBusinessChaseTemplate(clientId, businessId, nextId)
      onChanged?.(businessId, updated.chaseTemplateId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save chase template.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <label
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 12,
        color: B.muted,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      Template
      <select
        aria-label="Business chase template"
        value={value}
        disabled={saving}
        onChange={(e) => void handleChange(e.target.value)}
        style={{
          padding: '4px 8px',
          borderRadius: 6,
          border: `1px solid ${B.borderStrong}`,
          background: B.white,
          fontSize: 12,
          fontWeight: 600,
          color: B.text,
          maxWidth: 220,
          cursor: saving ? 'wait' : 'pointer',
        }}
      >
        <option value="">Default bookkeeping</option>
        {templates.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      {saving && <span>Saving...</span>}
      {error && <span style={{ color: B.redText }}>{error}</span>}
    </label>
  )
}
