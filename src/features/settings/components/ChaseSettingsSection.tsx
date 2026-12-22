'use client'
import { useState, useEffect, useCallback } from 'react'
import B from '@/styles/theme'
import { Card, CardHeader as CardHead } from '@/components/ui/card'
import SettingsToggle from './SettingsToggle'
import tenantsService, { type ChaseSettings } from '@/services/tenants.service'

const DEFAULTS: ChaseSettings = {
  autoChaseEnabled: false,
  chaseFrequencyDays: 7,
}

const MIN_DAYS = 1
const MAX_DAYS = 30

export default function ChaseSettingsSection() {
  const [settings, setSettings] = useState<ChaseSettings>(DEFAULTS)
  const [frequencyInput, setFrequencyInput] = useState(String(DEFAULTS.chaseFrequencyDays))
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const applySettings = (data: ChaseSettings) => {
    setSettings(data)
    setFrequencyInput(String(data.chaseFrequencyDays))
  }

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await tenantsService.getChaseSettings()
      applySettings(data)
      setLoaded(true)
    } catch (err) {
      setLoaded(false)
      setError(err instanceof Error ? err.message : 'Failed to load chase settings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleSave = async () => {
    const days = Number(frequencyInput)
    if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
      setError(`Chase frequency must be a whole number of days between ${MIN_DAYS} and ${MAX_DAYS}.`)
      setSuccess(false)
      return
    }

    setSaving(true)
    setError(null)
    setSuccess(false)
    try {
      const updated = await tenantsService.updateChaseSettings({
        autoChaseEnabled: settings.autoChaseEnabled,
        chaseFrequencyDays: days,
      })
      applySettings(updated)
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save chase settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHead
        titleSize={16}
        padding="16px 20px"
        title="Chase settings"
        sub="Control automatic chase emails for this firm"
      />
      <div style={{ padding: '12px 20px 20px' }}>
        {loading ? (
          <div style={{ fontSize: 14, color: B.muted, padding: '12px 0' }}>Loading...</div>
        ) : !loaded ? (
          <div>
            {error && <div style={{ fontSize: 13, color: B.redText, marginBottom: 10 }}>{error}</div>}
            <button
              type="button"
              onClick={load}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: `1px solid ${B.border}`,
                background: B.white,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <SettingsToggle
              on={settings.autoChaseEnabled}
              onChange={(v) => setSettings((s) => ({ ...s, autoChaseEnabled: v }))}
              label="Send automatic chase emails"
              hint="When on, the daily job can send chases for this firm. When off, agents can still send chases by hand from Chase manager."
            />

            <div style={{ marginTop: 16 }}>
              <label
                htmlFor="chase-frequency-days"
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: B.muted,
                  display: 'block',
                  marginBottom: 5,
                }}
              >
                Days to wait before another automatic chase
              </label>
              <input
                id="chase-frequency-days"
                type="number"
                min={MIN_DAYS}
                max={MAX_DAYS}
                step={1}
                value={frequencyInput}
                onChange={(e) => setFrequencyInput(e.target.value)}
                style={{
                  width: 120,
                  padding: '9px 12px',
                  borderRadius: 8,
                  border: `1px solid ${B.border}`,
                  fontSize: 13,
                  background: B.white,
                }}
              />
              <div style={{ fontSize: 12, color: B.muted, marginTop: 6, lineHeight: 1.45 }}>
                7 days means another chase can go after 7 days. Use a whole number from 1 to 30.
              </div>
            </div>

            <div
              style={{
                marginTop: 16,
                padding: '10px 12px',
                borderRadius: 8,
                background: B.surface,
                border: `1px solid ${B.border}`,
                fontSize: 13,
                color: B.text,
                lineHeight: 1.45,
              }}
            >
              Automatic chase only goes to clients set to auto. Clients start as manual, and you can
              still send those chases by hand from Chase manager.
            </div>

            {error && <div style={{ fontSize: 13, color: B.redText, marginTop: 10 }}>{error}</div>}
            {success && (
              <div style={{ fontSize: 13, color: B.greenText, marginTop: 10 }}>
                Chase settings saved.
              </div>
            )}

            <div
              style={{
                borderTop: `1px solid ${B.border}`,
                paddingTop: 16,
                marginTop: 20,
                display: 'flex',
                justifyContent: 'flex-end',
              }}
            >
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                style={{
                  padding: '9px 22px',
                  borderRadius: 8,
                  border: 'none',
                  background: saving ? B.light : B.primary,
                  color: '#fff',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: saving ? 'not-allowed' : 'pointer',
                }}
              >
                {saving ? 'Saving...' : 'Save chase settings'}
              </button>
            </div>
          </>
        )}
      </div>
    </Card>
  )
}
