'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import B from '@/styles/theme'
import { Card, CardHeader as CardHead } from '@/components/ui/card'
import tenantsService, { type FirmDetails } from '@/services/tenants.service'
import { useCurrentUser } from '@/components/auth/CurrentUserProvider'

export default function FirmDetailsSection() {
  const { refresh } = useCurrentUser()
  const [firmDetails, setFirmDetails] = useState<FirmDetails | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [logoBusy, setLogoBusy] = useState(false)
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadLogoPreview = useCallback(async (hasLogo: boolean) => {
    setLogoPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    if (!hasLogo) return
    try {
      const blob = await tenantsService.fetchLogoBlob()
      setLogoPreviewUrl(URL.createObjectURL(blob))
    } catch {
      /* preview optional */
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await tenantsService.getFirmDetails()
      setFirmDetails(data)
      await loadLogoPreview(Boolean(data.hasLogo))
    } catch {
      setError('Failed to load firm details.')
    } finally {
      setLoading(false)
    }
  }, [loadLogoPreview])

  useEffect(() => {
    load()
    return () => {
      setLogoPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
    }
  }, [load])

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return
    setLogoBusy(true)
    setError(null)
    try {
      const updated = await tenantsService.uploadLogo(file)
      setFirmDetails(updated)
      await loadLogoPreview(Boolean(updated.hasLogo))
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload logo.')
    } finally {
      setLogoBusy(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleLogoRemove = async () => {
    setLogoBusy(true)
    setError(null)
    try {
      const updated = await tenantsService.deleteLogo()
      setFirmDetails(updated)
      await loadLogoPreview(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove logo.')
    } finally {
      setLogoBusy(false)
    }
  }

  const handleSave = async () => {
    if (!firmDetails) return
    setSaving(true)
    setError(null)
    setSuccess(false)
    try {
      const updated = await tenantsService.updateFirmDetails({
        firmName: firmDetails.firmName,
        contactName: firmDetails.contactName,
        contactEmail: firmDetails.contactEmail,
        phone: firmDetails.phone,
        address: firmDetails.address,
        postcode: firmDetails.postcode,
      })
      setFirmDetails(updated)
      await refresh()
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch {
      setError('Failed to save changes.')
    } finally {
      setSaving(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 14px',
    borderRadius: 8,
    border: `1px solid ${B.border}`,
    fontSize: 14,
    outline: 'none',
    boxSizing: 'border-box',
  }

  const labelStyle: React.CSSProperties = {
    fontSize: 13,
    fontWeight: 600,
    color: B.muted,
    display: 'block',
    marginBottom: 5,
  }

  return (
    <Card>
      <CardHead
        titleSize={16}
        padding="16px 20px"
        title="Firm details"
        sub="Your practice information"
      />
      <div style={{ padding: '20px' }}>
        {loading ? (
          <div style={{ fontSize: 14, color: B.muted, padding: '12px 0' }}>Loading...</div>
        ) : (
          <>
            {firmDetails?.needsFirmDetails && (
              <div
                style={{
                  marginBottom: 16,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: B.noticeBg,
                  border: `1px solid ${B.noticeBorder}`,
                  color: B.noticeText,
                  fontSize: 13,
                  lineHeight: 1.45,
                }}
              >
                Fill in your actual firm name, contact, phone, address, and postcode to clear the
                warning banner. If you signed up with Google, replace the temporary name with your
                actual firm name.
              </div>
            )}
            <div
              style={{
                marginBottom: 20,
                padding: 16,
                borderRadius: 8,
                border: `1px solid ${B.border}`,
                background: B.surface,
                display: 'flex',
                gap: 16,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 12,
                  border: `1px solid ${B.border}`,
                  background: B.white,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {logoPreviewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoPreviewUrl}
                    alt="Firm logo"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <span style={{ fontSize: 12, color: B.muted }}>No logo</span>
                )}
              </div>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: B.text, marginBottom: 4 }}>
                  Firm logo
                </div>
                <div style={{ fontSize: 12, color: B.muted, marginBottom: 10, lineHeight: 1.4 }}>
                  JPEG, PNG, GIF or WebP · max 2 MB. Stored in Object Storage when configured (good
                  for upload tests).
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
                />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={logoBusy}
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      padding: '7px 14px',
                      borderRadius: 8,
                      border: `1px solid ${B.border}`,
                      background: B.white,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: logoBusy ? 'not-allowed' : 'pointer',
                      color: B.text,
                    }}
                  >
                    {logoBusy ? 'Working…' : firmDetails?.hasLogo ? 'Replace image' : 'Upload image'}
                  </button>
                  {firmDetails?.hasLogo && (
                    <button
                      type="button"
                      disabled={logoBusy}
                      onClick={() => void handleLogoRemove()}
                      style={{
                        padding: '7px 14px',
                        borderRadius: 8,
                        border: `1px solid ${B.border}`,
                        background: B.white,
                        fontSize: 12,
                        fontWeight: 500,
                        cursor: logoBusy ? 'not-allowed' : 'pointer',
                        color: B.redText,
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              {(
                [
                  ['Firm name', 'firmName', 'text'],
                  ['Primary contact', 'contactName', 'text'],
                  ['Email', 'contactEmail', 'email'],
                  ['Phone', 'phone', 'text'],
                ] as [string, keyof FirmDetails, string][]
              ).map(([label, field, type]) => (
                <div key={field}>
                  <label style={labelStyle}>{label}</label>
                  <input
                    type={type}
                    value={(firmDetails?.[field] as string) ?? ''}
                    onChange={(e) =>
                      setFirmDetails((prev) => (prev ? { ...prev, [field]: e.target.value } : prev))
                    }
                    style={inputStyle}
                  />
                </div>
              ))}

              <div style={{ gridColumn: '1/-1' }}>
                <label style={labelStyle}>Address</label>
                <input
                  value={firmDetails?.address ?? ''}
                  onChange={(e) =>
                    setFirmDetails((prev) => (prev ? { ...prev, address: e.target.value } : prev))
                  }
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Postcode</label>
                <input
                  value={firmDetails?.postcode ?? ''}
                  onChange={(e) =>
                    setFirmDetails((prev) => (prev ? { ...prev, postcode: e.target.value } : prev))
                  }
                  style={inputStyle}
                />
              </div>
            </div>

            {error && <div style={{ fontSize: 13, color: B.redText, marginTop: 10 }}>{error}</div>}
            {success && (
              <div style={{ fontSize: 13, color: B.greenText, marginTop: 10 }}>Changes saved.</div>
            )}

            <div
              style={{
                borderTop: `1px solid ${B.border}`,
                paddingTop: 16,
                marginTop: 16,
                display: 'flex',
                justifyContent: 'flex-end',
              }}
            >
              <button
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
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </>
        )}
      </div>
    </Card>
  )
}
