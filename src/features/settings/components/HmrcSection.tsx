'use client'
import { useEffect, useRef, useState } from 'react'
import B from '@/styles/theme'
import { Card, CardHeader as CardHead } from '@/components/ui/card'
import { hmrcService, type HmrcStatus } from '@/services/hmrc.service'
import SandboxTestUsersCard from './SandboxTestUsersCard'
import Tooltip from '@/components/ui/Tooltip'
import { isHmrcSandboxUiEnabled } from '@/lib/hmrc/sandboxUi'

function fraudHeadersLabel(tested: boolean, valid: boolean | null, hasWarnings?: boolean): string {
  if (!tested) return 'Not tested yet'
  if (valid === true && hasWarnings) return 'Valid (warnings)'
  if (valid === true) return 'Valid'
  if (valid === false) return 'Issues found'
  return 'Tested'
}

const API_SUBSCRIPTIONS_ALL: Array<{ api: string; s: string; sandboxOnly?: boolean }> = [
  { api: 'SA Individual Details v2.0', s: 'live' },
  { api: 'Business Details v2.0', s: 'live' },
  { api: 'Agent Authorisation v1.0', s: 'live' },
  { api: 'Obligations v3.0', s: 'live' },
  { api: 'Self-Employment Business v4.0', s: 'live' },
  { api: 'Property Business v6.0', s: 'live' },
  { api: 'SA Test Support v1.0 (sandbox)', s: 'live', sandboxOnly: true },
  { api: 'BISS v3.0', s: 'live' },
  { api: 'SA Accounts v4.0', s: 'live' },
  { api: 'Individual Calculations v8.0', s: 'pending' },
]

const outlineBtn: React.CSSProperties = {
  padding: '9px 18px',
  borderRadius: 8,
  border: `1px solid ${B.border}`,
  background: B.white,
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
  color: B.text,
}

function fmt(date?: string | null): string {
  if (!date) return '-'
  return new Date(date).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fmtDate(date?: string | null): string {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function tokenStatusLabel(status?: HmrcStatus): string {
  if (!status?.connected) return 'Inactive'
  const expires = status.accessTokenExpiresAt ? new Date(status.accessTokenExpiresAt) : null
  if (expires && expires < new Date()) return 'Expired'
  return 'Active'
}

/** ARN is rendered separately as an editable row — excluded from this list */
function buildRows(
  status: HmrcStatus | null,
  fraudTested: boolean,
  fraudValid: boolean | null,
  fraudHasWarnings?: boolean,
  showFraudTestRow = true,
): [string, string][] {
  const fraudLabel = status?.connected
    ? fraudHeadersLabel(fraudTested, fraudValid, fraudHasWarnings)
    : '-'

  const rows: [string, string][] = !status?.connected
    ? [
        ['Gateway ID', 'Not connected'],
        ['Token status', 'Inactive'],
        ['Token expires', '-'],
        ['Refresh expires', '-'],
        ['Connected since', '-'],
      ]
    : [
        ['Gateway ID', '-'],
        ['Token status', tokenStatusLabel(status)],
        ['Token expires', fmt(status.accessTokenExpiresAt)],
        ['Refresh expires', fmtDate(status.refreshTokenExpiresAt)],
        ['Connected since', fmtDate(status.connectedAt)],
      ]

  if (showFraudTestRow) {
    rows.push(['Fraud headers', fraudLabel])
  }
  return rows
}

export default function HmrcSection() {
  const sandboxUi = isHmrcSandboxUiEnabled()
  const apiSubscriptions = API_SUBSCRIPTIONS_ALL.filter((a) => sandboxUi || !a.sandboxOnly)
  const [hmrcStatus, setHmrcStatus] = useState<HmrcStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [disconnectError, setDisconnectError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState<string | null>(null)
  const [refreshSuccess, setRefreshSuccess] = useState(false)

  const [fraudTesting, setFraudTesting] = useState(false)
  const [fraudFeedbackTesting, setFraudFeedbackTesting] = useState(false)
  const [fraudTested, setFraudTested] = useState(false)
  const [fraudValid, setFraudValid] = useState<boolean | null>(null)
  const [fraudHasWarnings, setFraudHasWarnings] = useState(false)
  const [fraudError, setFraudError] = useState<string | null>(null)
  const [fraudDetail, setFraudDetail] = useState<string | null>(null)

  // ARN inline edit state
  const [arnEditing, setArnEditing] = useState(false)
  const [arnInput, setArnInput] = useState('')
  const [arnSaving, setArnSaving] = useState(false)
  const [arnError, setArnError] = useState<string | null>(null)
  const arnInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    hmrcService
      .getStatus()
      .then((s) => setHmrcStatus(s))
      .catch(() => setHmrcStatus({ connected: false }))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (arnEditing) arnInputRef.current?.focus()
  }, [arnEditing])

  const connected = hmrcStatus?.connected ?? false
  const rows = buildRows(hmrcStatus, fraudTested, fraudValid, fraudHasWarnings, sandboxUi)

  async function handleSaveArn() {
    const trimmed = arnInput.trim()
    if (!trimmed) return
    setArnSaving(true)
    setArnError(null)
    try {
      const result = await hmrcService.updateArn(trimmed)
      setHmrcStatus((prev) => (prev ? { ...prev, arn: result.arn } : prev))
      setArnEditing(false)
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        (err as { message?: string })?.message ??
        'Failed to save ARN.'
      setArnError(msg)
    } finally {
      setArnSaving(false)
    }
  }

  async function handleRefreshToken() {
    setRefreshing(true)
    setRefreshError(null)
    setRefreshSuccess(false)
    try {
      await hmrcService.refreshToken()
      const latest = await hmrcService.getStatus()
      setHmrcStatus(latest)
      setRefreshSuccess(true)
      setTimeout(() => setRefreshSuccess(false), 3000)
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        (err as { message?: string })?.message ??
        'Failed to refresh HMRC token. You may need to reconnect HMRC.'
      setRefreshError(msg)
    } finally {
      setRefreshing(false)
    }
  }

  async function handleTestFraudHeaders() {
    setFraudTesting(true)
    setFraudError(null)
    setFraudDetail(null)
    try {
      const result = await hmrcService.validateFraudHeaders()
      setFraudTested(true)
      setFraudValid(result.valid)
      setFraudHasWarnings(result.hasWarnings ?? false)

      if (result.valid && result.hasWarnings && result.warningHeaders?.length) {
        const remaining = result.warningHeaders.filter(
          (h: string) => h !== 'gov-client-multi-factor'
        )
        if (remaining.length > 0) {
          setFraudDetail(
            `Headers passed with warnings: ${remaining.join(', ')}. ` +
              'Add HMRC_VENDOR_LICENSE_IDS to .env if you have a software license ID from HMRC Developer Hub.'
          )
        } else {
          setFraudDetail('HMRC accepted the fraud prevention headers for this session.')
        }
      } else if (result.valid) {
        setFraudDetail('HMRC accepted the fraud prevention headers for this session.')
      } else if (result.message) {
        setFraudDetail(result.message)
      } else if (result.errors?.length) {
        setFraudDetail('HMRC reported invalid headers. Check API response for details.')
      }
    } catch (err: unknown) {
      setFraudTested(true)
      setFraudValid(false)
      const msg =
        (err as { message?: string })?.message ?? 'Failed to validate fraud headers with HMRC.'
      setFraudError(msg)
    } finally {
      setFraudTesting(false)
    }
  }

  async function handleCheckObligationsFeedback() {
    setFraudFeedbackTesting(true)
    setFraudError(null)
    setFraudDetail(null)
    try {
      const result = await hmrcService.getFraudValidationFeedback('obligations-mtd')
      setFraudTested(true)
      setFraudValid(result.valid)
      setFraudHasWarnings(result.warningCount > 0)
      if (result.requestCount === 0) {
        setFraudDetail(result.detail)
      } else if (result.valid) {
        setFraudDetail(
          `Obligations feedback OK (${result.requestCount} endpoint(s))` +
            (result.warningCount ? ` (${result.warningCount} with warnings).` : '.') +
            (result.detail ? `\n${result.detail}` : '')
        )
      } else {
        setFraudDetail(
          `Obligations feedback has ${result.invalidCount} invalid request(s).\n${result.detail}`
        )
      }
    } catch (err: unknown) {
      setFraudTested(true)
      setFraudValid(false)
      const msg =
        (err as { message?: string })?.message ??
        'Failed to get Obligations fraud validation-feedback.'
      setFraudError(msg)
    } finally {
      setFraudFeedbackTesting(false)
    }
  }

  async function handleConnect() {
    setConnecting(true)
    setConnectError(null)
    try {
      const authUrl = await hmrcService.getConnectUrl()
      window.location.href = authUrl
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message ??
        (err as { message?: string })?.message ??
        'Could not start HMRC connection.'
      setConnectError(msg)
      setConnecting(false)
    }
  }

  return (
    <>
      {/* ── Disconnect confirmation modal ── */}
      {showModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={() => setShowModal(false)}
        >
          <div
            style={{
              background: B.white,
              borderRadius: 12,
              padding: '28px 28px 24px',
              width: 400,
              boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 16, fontWeight: 700, color: B.text, marginBottom: 10 }}>
              Disconnect HMRC?
            </div>
            <div style={{ fontSize: 13, color: B.muted, lineHeight: 1.6, marginBottom: 24 }}>
              Disconnecting will remove the active HMRC connection for this firm. You can reconnect
              later when needed.
            </div>
            {disconnectError && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '10px 14px',
                  background: B.redBg,
                  border: '1px solid #FECACA',
                  borderRadius: 8,
                  fontSize: 13,
                  color: B.redText,
                }}
              >
                {disconnectError}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                style={outlineBtn}
                onClick={() => {
                  setShowModal(false)
                  setDisconnectError(null)
                }}
              >
                Cancel
              </button>
              <button
                style={{
                  padding: '9px 18px',
                  borderRadius: 8,
                  border: '1px solid #FECACA',
                  background: B.redBg,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: disconnecting ? 'not-allowed' : 'pointer',
                  color: B.redText,
                  opacity: disconnecting ? 0.7 : 1,
                }}
                disabled={disconnecting}
                onClick={async () => {
                  setDisconnecting(true)
                  setDisconnectError(null)
                  try {
                    await hmrcService.disconnect()
                    setHmrcStatus({ connected: false })
                    setShowModal(false)
                  } catch (err: unknown) {
                    const msg =
                      (err as { response?: { data?: { message?: string } } })?.response?.data
                        ?.message ??
                      (err as { message?: string })?.message ??
                      'Failed to disconnect. Please try again.'
                    setDisconnectError(msg)
                  } finally {
                    setDisconnecting(false)
                  }
                }}
              >
                {disconnecting ? 'Disconnecting...' : 'Disconnect HMRC'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {sandboxUi && (
          <SandboxTestUsersCard
            hmrcConnected={connected}
            onSaveArn={async (arn) => {
              const result = await hmrcService.updateArn(arn)
              setHmrcStatus((prev) => (prev ? { ...prev, arn: result.arn } : prev))
            }}
          />
        )}

        <Card>
          <CardHead
            titleSize={16}
            padding="16px 20px"
            title="HMRC connection status"
            sub="OAuth 2.0 via Government Gateway"
          />
          <div style={{ padding: '20px' }}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: B.muted, fontSize: 14 }}>
                Loading...
              </div>
            ) : (
              <>
                {/* Status banner */}
                {connected ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      marginBottom: 20,
                      padding: '14px 16px',
                      background: B.greenBg,
                      borderRadius: 10,
                      border: '1px solid #A7F3D0',
                    }}
                  >
                    <div style={{ width: 10, height: 10, borderRadius: 5, background: B.green }} />
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: B.greenText }}>
                        Connected to HMRC
                      </div>
                      <div style={{ fontSize: 12, color: '#047857' }}>
                        Agent Services Account linked and active
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      marginBottom: 20,
                      padding: '14px 16px',
                      background: B.surface,
                      borderRadius: 10,
                      border: `1px solid ${B.border}`,
                    }}
                  >
                    <div style={{ width: 10, height: 10, borderRadius: 5, background: B.light }} />
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: B.text }}>
                        Not connected to HMRC
                      </div>
                      <div style={{ fontSize: 12, color: B.muted }}>
                        No active Government Gateway connection
                      </div>
                    </div>
                  </div>
                )}

                {/* ARN row — editable when connected */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 0',
                    borderBottom: `1px solid ${B.borderLight}`,
                  }}
                >
                  <span style={{ fontSize: 13, color: B.muted }}>ARN</span>
                  {!connected ? (
                    <span style={{ fontSize: 13, fontWeight: 500, color: B.light }}>Not set</span>
                  ) : arnEditing ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        ref={arnInputRef}
                        value={arnInput}
                        onChange={(e) => setArnInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveArn()
                          if (e.key === 'Escape') {
                            setArnEditing(false)
                            setArnError(null)
                          }
                        }}
                        placeholder="e.g. EARN0713416"
                        style={{
                          fontFamily: 'monospace',
                          fontSize: 13,
                          padding: '6px 10px',
                          borderRadius: 7,
                          border: `1px solid ${arnError ? '#FECACA' : B.border}`,
                          outline: 'none',
                          width: 160,
                        }}
                      />
                      <button
                        onClick={handleSaveArn}
                        disabled={arnSaving || !arnInput.trim()}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 7,
                          border: 'none',
                          background: arnSaving || !arnInput.trim() ? B.light : B.primary,
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: arnSaving || !arnInput.trim() ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {arnSaving ? '...' : 'Save'}
                      </button>
                      <button
                        onClick={() => {
                          setArnEditing(false)
                          setArnError(null)
                        }}
                        style={{
                          padding: '4px 8px',
                          borderRadius: 6,
                          border: `1px solid ${B.border}`,
                          background: B.white,
                          fontSize: 11,
                          cursor: 'pointer',
                          color: B.muted,
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {hmrcStatus?.arn ? (
                        <span style={{ fontSize: 12, fontWeight: 500, fontFamily: 'monospace' }}>
                          {hmrcStatus.arn}
                        </span>
                      ) : (
                        <span style={{ fontSize: 12, color: B.amberText, fontWeight: 500 }}>
                          Not set
                        </span>
                      )}
                      <Tooltip
                        content="Agent Reference Number from your HMRC Agent Services Account"
                        side="top"
                        maxWidth={260}
                      >
                      <button
                        type="button"
                        onClick={() => {
                          setArnInput(hmrcStatus?.arn ?? '')
                          setArnEditing(true)
                        }}
                        aria-label="Edit ARN"
                        style={{
                          padding: '2px 6px',
                          borderRadius: 5,
                          border: `1px solid ${B.border}`,
                          background: B.surface,
                          fontSize: 11,
                          cursor: 'pointer',
                          color: B.muted,
                          lineHeight: 1,
                        }}
                      >
                        Edit
                      </button>
                      </Tooltip>
                    </div>
                  )}
                </div>
                {arnError && (
                  <div
                    style={{ fontSize: 11, color: B.redText, marginBottom: 4, textAlign: 'right' }}
                  >
                    {arnError}
                  </div>
                )}

                {/* Remaining connection detail rows */}
                {rows.map(([k, v], i) => (
                  <div
                    key={k}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: i < rows.length - 1 ? `1px solid ${B.borderLight}` : 'none',
                    }}
                  >
                    <span style={{ fontSize: 13, color: B.muted }}>{k}</span>
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 500,
                        color:
                          v === '-' || v === 'Not connected' || v === 'Inactive'
                            ? B.light
                            : 'inherit',
                        fontFamily: k === 'Gateway ID' ? 'monospace' : 'inherit',
                      }}
                    >
                      {v}
                    </span>
                  </div>
                ))}

                {connectError && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 14px',
                      background: B.redBg,
                      border: '1px solid #FECACA',
                      borderRadius: 8,
                      fontSize: 13,
                      color: B.redText,
                    }}
                  >
                    {connectError}
                  </div>
                )}

                {/* Refresh feedback */}
                {refreshError && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 14px',
                      background: B.redBg,
                      border: '1px solid #FECACA',
                      borderRadius: 8,
                      fontSize: 13,
                      color: B.redText,
                    }}
                  >
                    {refreshError}
                  </div>
                )}
                {refreshSuccess && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 14px',
                      background: B.greenBg,
                      border: '1px solid #A7F3D0',
                      borderRadius: 8,
                      fontSize: 13,
                      color: B.greenText,
                    }}
                  >
                    HMRC access token refreshed successfully.
                  </div>
                )}
                {sandboxUi && fraudError && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 14px',
                      background: B.redBg,
                      border: '1px solid #FECACA',
                      borderRadius: 8,
                      fontSize: 13,
                      color: B.redText,
                    }}
                  >
                    {fraudError}
                  </div>
                )}
                {sandboxUi && fraudDetail && !fraudError && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 14px',
                      background: fraudValid
                        ? fraudHasWarnings
                          ? B.amberBg
                          : B.greenBg
                        : B.amberBg,
                      border: `1px solid ${fraudValid ? (fraudHasWarnings ? '#FDE68A' : '#A7F3D0') : '#FDE68A'}`,
                      borderRadius: 8,
                      fontSize: 13,
                      color: fraudValid
                        ? fraudHasWarnings
                          ? B.amberText
                          : B.greenText
                        : B.amberText,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {fraudDetail}
                  </div>
                )}

                {/* Action buttons */}
                <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
                  {connected ? (
                    <>
                      <button
                        style={{
                          ...outlineBtn,
                          cursor: refreshing ? 'not-allowed' : 'pointer',
                          opacity: refreshing ? 0.7 : 1,
                        }}
                        onClick={handleRefreshToken}
                        disabled={refreshing}
                      >
                        {refreshing ? 'Refreshing...' : 'Refresh token'}
                      </button>
                      {sandboxUi && (
                        <>
                          <button
                            style={{
                              ...outlineBtn,
                              cursor: fraudTesting ? 'not-allowed' : 'pointer',
                              opacity: fraudTesting ? 0.7 : 1,
                            }}
                            onClick={handleTestFraudHeaders}
                            disabled={fraudTesting || fraudFeedbackTesting}
                          >
                            {fraudTesting ? 'Testing...' : 'Test fraud headers'}
                          </button>
                          <button
                            style={{
                              ...outlineBtn,
                              cursor: fraudFeedbackTesting ? 'not-allowed' : 'pointer',
                              opacity: fraudFeedbackTesting ? 0.7 : 1,
                            }}
                            onClick={handleCheckObligationsFeedback}
                            disabled={fraudTesting || fraudFeedbackTesting}
                          >
                            {fraudFeedbackTesting ? 'Checking...' : 'Obligations feedback'}
                          </button>
                        </>
                      )}
                      <button
                        style={{
                          padding: '9px 18px',
                          borderRadius: 8,
                          border: '1px solid #FECACA',
                          background: B.redBg,
                          fontSize: 13,
                          fontWeight: 500,
                          cursor: 'pointer',
                          color: B.redText,
                        }}
                        onClick={() => setShowModal(true)}
                      >
                        Disconnect
                      </button>
                    </>
                  ) : (
                    <button
                      style={{
                        padding: '9px 20px',
                        borderRadius: 8,
                        border: 'none',
                        background: connecting ? B.light : B.primary,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: connecting ? 'not-allowed' : 'pointer',
                        color: '#fff',
                        opacity: connecting ? 0.7 : 1,
                      }}
                      onClick={handleConnect}
                      disabled={connecting}
                    >
                      {connecting ? 'Redirecting to HMRC...' : 'Connect to HMRC'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </Card>

        <Card>
          <CardHead titleSize={16} padding="16px 20px" title="API subscriptions" />
          <div style={{ padding: '8px 20px 14px' }}>
            {apiSubscriptions.map((a, i) => (
              <div
                key={a.api}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '7px 0',
                  borderBottom:
                    i < apiSubscriptions.length - 1 ? `1px solid ${B.borderLight}` : 'none',
                }}
              >
                <span style={{ fontSize: 13, fontFamily: 'monospace' }}>{a.api}</span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '3px 9px',
                    borderRadius: 10,
                    background: a.s === 'live' ? B.greenBg : B.amberBg,
                    color: a.s === 'live' ? B.greenText : B.amberText,
                  }}
                >
                  {a.s === 'live' ? 'Production' : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  )
}
