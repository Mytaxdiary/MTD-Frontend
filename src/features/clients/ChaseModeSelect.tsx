'use client'
import { useState } from 'react'
import B from '@/styles/theme'
import { clientsService } from '@/services/clients.service'

export type ChaseMode = 'auto' | 'manual'

export function normalizeChaseMode(mode?: string | null): ChaseMode {
  return mode === 'auto' ? 'auto' : 'manual'
}

export default function ChaseModeSelect({
  clientId,
  chaseMode,
  onChanged,
}: {
  clientId: string
  chaseMode?: string | null
  onChanged?: (mode: ChaseMode) => void
}) {
  const mode = normalizeChaseMode(chaseMode)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleChange = async (next: ChaseMode) => {
    if (next === mode || saving) return
    setSaving(true)
    setError(null)
    try {
      const updated = await clientsService.updateChaseMode(clientId, next)
      onChanged?.(normalizeChaseMode(updated.chaseMode))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save chase mode.')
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
    >
      Chase
      <select
        aria-label="Client chase mode"
        value={mode}
        disabled={saving}
        onChange={(e) => void handleChange(e.target.value === 'auto' ? 'auto' : 'manual')}
        onClick={(e) => e.stopPropagation()}
        style={{
          padding: '4px 8px',
          borderRadius: 6,
          border: `1px solid ${B.borderStrong}`,
          background: B.white,
          fontSize: 12,
          fontWeight: 600,
          color: B.text,
          cursor: saving ? 'wait' : 'pointer',
        }}
      >
        <option value="manual">Manual</option>
        <option value="auto">Auto</option>
      </select>
      {saving && <span>Saving...</span>}
      {error && <span style={{ color: B.redText }}>{error}</span>}
    </label>
  )
}
