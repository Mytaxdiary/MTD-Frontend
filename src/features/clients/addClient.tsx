'use client'
import { useCallback, useEffect, useState } from 'react'
import B from '@/styles/theme'
import { clientsService, type ClientRecord } from '@/services/clients.service'
import BulkImportTab from './BulkImportTab'

function apiErrorMessage(err: unknown): string {
  const raw = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data
    ?.message
  if (Array.isArray(raw)) return raw.join(' ')
  if (typeof raw === 'string') return raw
  return (err as { message?: string })?.message ?? 'Something went wrong. Please try again.'
}

function apiStatusCode(err: unknown): number | undefined {
  return (err as Error & { statusCode?: number })?.statusCode
}

function formatNino(nino: string): string {
  const clean = nino.replace(/\s/g, '').toUpperCase()
  return clean.replace(/(.{2})(?=.)/g, '$1 ').trim()
}

function daysLeft(expiresAt?: string): number | null {
  if (!expiresAt) return null
  const diff = new Date(expiresAt).getTime() - Date.now()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

function fmtDate(d?: string): string {
  if (!d) return '-'
  return new Date(d).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

type InvBadge = { label: string; bg: string; c: string; border: string }

function invitationBadge(inv: ClientRecord): InvBadge {
  const map: Record<string, InvBadge> = {
    pending_sent: {
      label: 'Awaiting client',
      bg: '#FFFBEB',
      c: '#92400E',
      border: '#FDE68A',
    },
    pending_unsent: {
      label: 'Not sent',
      bg: '#FEF2F2',
      c: '#991B1B',
      border: '#FECACA',
    },
    expired: {
      label: 'Expired',
      bg: '#F8FAFC',
      c: '#64748B',
      border: '#E2E8F0',
    },
    rejected: {
      label: 'Declined',
      bg: '#FEF2F2',
      c: '#991B1B',
      border: '#FECACA',
    },
    cancelled: {
      label: 'Cancelled',
      bg: '#F8FAFC',
      c: '#64748B',
      border: '#E2E8F0',
    },
    deauthorised: {
      label: 'Deauthorised',
      bg: '#FEF2F2',
      c: '#991B1B',
      border: '#FECACA',
    },
    accepted: {
      label: 'Accepted - linking',
      bg: '#EEF2FF',
      c: '#3730A3',
      border: '#C7D2FE',
    },
    'partial-auth': {
      label: 'Partial auth - linking',
      bg: '#EEF2FF',
      c: '#3730A3',
      border: '#C7D2FE',
    },
  }
  if (inv.invitationStatus === 'pending') {
    return inv.invitationId ? map.pending_sent : map.pending_unsent
  }
  return (
    map[inv.invitationStatus] ?? {
      label: inv.invitationStatus,
      bg: '#F8FAFC',
      c: '#64748B',
      border: '#E2E8F0',
    }
  )
}

function invitationHint(inv: ClientRecord): string {
  switch (inv.invitationStatus) {
    case 'pending':
      if (!inv.invitationId) return 'Invitation was not sent to HMRC. Send now to authorise.'
      if (inv.invitationSentAt) {
        const days = daysLeft(inv.invitationExpiresAt)
        const sent = fmtDate(inv.invitationSentAt)
        if (days === 0) return `Sent ${sent}, expires today`
        if (days !== null && days > 0) return `Sent ${sent}, ${days}d left`
        return `Sent ${sent}`
      }
      return 'Sent to HMRC, awaiting client acceptance'
    case 'expired':
      return inv.invitationSentAt
        ? `Expired (originally sent ${fmtDate(inv.invitationSentAt)})`
        : 'Invitation expired. Resend to re-invite.'
    case 'rejected':
      return 'Client declined the HMRC authorisation request'
    case 'cancelled':
      return 'Invitation was cancelled. Resend to re-invite.'
    case 'deauthorised':
      return 'Client removed your firm as their agent'
    case 'accepted':
    case 'partial-auth':
      return 'Client accepted - waiting for HMRC relationship to activate. Refresh from the client page if this persists.'
    default:
      return ''
  }
}

export default function AddClient({ navigate = () => {} }: { navigate?: (route: string) => void }) {
  const [nino, setNino] = useState('')
  const [clientName, setClientName] = useState('')
  const [postcode, setPostcode] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [utr, setUtr] = useState('')
  const [phone, setPhone] = useState('')
  const [personalMsg, setPersonalMsg] = useState(
    "Hi {name}, we're setting up your Making Tax Digital account. You'll receive an email from HMRC shortly. Please accept the authorisation link so we can manage your quarterly updates."
  )
  const [agentType, setAgentType] = useState('main')
  const [showAdvanced, setShowAdvanced] = useState(false)
  /** When true, save client only - HMRC invite sent later via Resend. */
  const [deferHmrcInvite, setDeferHmrcInvite] = useState(false)
  const [sent, setSent] = useState(false)
  const [invitationSent, setInvitationSent] = useState(true)
  const [invitationDeferred, setInvitationDeferred] = useState(false)
  const [relationshipLinked, setRelationshipLinked] = useState(false)
  const [sentWarning, setSentWarning] = useState<string | null>(null)
  const [sentClient, setSentClient] = useState<ClientRecord | null>(null)
  const [mode, setMode] = useState('single')

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const [pendingClients, setPendingClients] = useState<ClientRecord[]>([])
  const [pendingLoading, setPendingLoading] = useState(true)
  const [pendingLoadError, setPendingLoadError] = useState<string | null>(null)
  const [resendingId, setResendingId] = useState<string | null>(null)
  const [resendPanelError, setResendPanelError] = useState<string | null>(null)

  const loadPending = useCallback(() => {
    setPendingLoading(true)
    setPendingLoadError(null)
    clientsService
      .listInvitationPanel()
      .then((clients) => setPendingClients(clients))
      .catch((err) => {
        setPendingClients([])
        setPendingLoadError(apiErrorMessage(err))
      })
      .finally(() => setPendingLoading(false))
  }, [])

  useEffect(() => {
    loadPending()
  }, [loadPending, sent])

  const ninoClean = nino.replace(/\s/g, '')
  const ninoFormatted = ninoClean
    .toUpperCase()
    .replace(/(.{2})(?=.)/g, '$1 ')
    .trim()
  const ninoValid = ninoClean.length === 9
  const emailValid = clientEmail.includes('@') && clientEmail.includes('.')
  const postcodeValid = postcode.trim().length >= 5
  const utrClean = utr.replace(/\s/g, '')
  const utrValid = utrClean.length === 0 || /^\d{10}$/.test(utrClean)
  const formComplete =
    ninoValid && clientName.length > 0 && emailValid && postcodeValid && utrValid

  async function handleSubmit() {
    if (!formComplete) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const result = await clientsService.create({
        name: clientName,
        nino: ninoClean,
        postcode: postcode.trim(),
        email: clientEmail,
        phone: phone.trim() || undefined,
        utr: utrClean || undefined,
        agentType,
        personalMessage: personalMsg,
        sendHmrcInvitation: !deferHmrcInvite,
      })
      setSentClient(result.client)
      setInvitationSent(result.invitationSent)
      setInvitationDeferred(!!result.invitationDeferred)
      setRelationshipLinked(!!result.relationshipLinked)
      setSentWarning(result.warning ?? null)
      setSent(true)
    } catch (err: unknown) {
      const msg = apiErrorMessage(err)
      if (apiStatusCode(err) === 409) {
        setSubmitError(`${msg} Use Resend invitation in the panel on the right.`)
        loadPending()
      } else {
        setSubmitError(msg)
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResend(client: ClientRecord) {
    setResendingId(client.id)
    setResendPanelError(null)
    try {
      const result = await clientsService.resendInvitation(client.id, {
        personalMessage: personalMsg.replace(/\{name\}/g, client.name),
      })
      loadPending()
      if (result.relationshipLinked) {
        setResendPanelError(null)
      } else if (!result.invitationSent && result.warning) {
        setResendPanelError(`${client.name}: ${result.warning}`)
      }
    } catch (err: unknown) {
      setResendPanelError(`${client.name}: ${apiErrorMessage(err)}`)
    } finally {
      setResendingId(null)
    }
  }

  function resetForm() {
    setSent(false)
    setInvitationSent(true)
    setInvitationDeferred(false)
    setRelationshipLinked(false)
    setDeferHmrcInvite(false)
    setSentWarning(null)
    setSentClient(null)
    setNino('')
    setClientName('')
    setPostcode('')
    setClientEmail('')
    setUtr('')
    setPhone('')
    setSubmitError(null)
  }

  return (
    <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          padding: '14px 28px',
          background: B.white,
          borderBottom: `1px solid ${B.borderStrong}`,
          flexShrink: 0,
        }}
      >
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.01em' }}>Add client</div>
        <div style={{ fontSize: 15, color: B.muted, marginTop: 3 }}>
          Send an HMRC authorisation invitation to a new client
        </div>
      </div>

      <div style={{ padding: '18px 28px', flex: 1 }}>
        {/* Tabs above the grid so Invitations aligns with the form card */}
        <div
          style={{
            display: 'flex',
            gap: 4,
            padding: 4,
            background: B.surface,
            borderRadius: 10,
            width: 'fit-content',
            marginBottom: 14,
            border: `1px solid ${B.borderStrong}`,
          }}
        >
          {[
            { k: 'single', l: 'Single client' },
            { k: 'bulk', l: 'Bulk import (CSV)' },
          ].map((m) => (
            <button
              key={m.k}
              onClick={() => setMode(m.k)}
              style={{
                padding: '9px 18px',
                borderRadius: 8,
                border: 'none',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                background: mode === m.k ? B.white : 'transparent',
                color: mode === m.k ? B.text : B.muted,
                boxShadow: mode === m.k ? B.cardShadow : 'none',
              }}
            >
              {m.l}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 380px',
            gap: 18,
            alignItems: 'start',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {mode === 'single' && !sent && (
              <div
                style={{
                  background: B.white,
                  borderRadius: 12,
                  border: `1px solid ${B.borderStrong}`,
                  boxShadow: B.cardShadow,
                  padding: '22px',
                }}
              >
                <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 18 }}>
                  Client details
                </div>

                {/* NINO */}
                <div style={{ marginBottom: 16 }}>
                  <label
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: B.muted,
                      display: 'block',
                      marginBottom: 6,
                    }}
                  >
                    National Insurance number (NINO) *
                  </label>
                  <input
                    value={ninoFormatted}
                    onChange={(e) => setNino(e.target.value)}
                    placeholder="QQ 12 34 56 C"
                    maxLength={13}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 8,
                      border: `1px solid ${nino.length > 0 && !ninoValid ? '#FCA5A5' : B.borderStrong}`,
                      fontSize: 15,
                      fontFamily: 'monospace',
                      letterSpacing: '0.08em',
                      outline: 'none',
                    }}
                  />
                  {nino.length > 0 && !ninoValid && (
                    <div style={{ fontSize: 11, color: B.red, marginTop: 4 }}>
                      NINO must be 9 characters (2 letters, 6 digits, 1 letter)
                    </div>
                  )}
                </div>

                {/* Client name */}
                <div style={{ marginBottom: 16 }}>
                  <label
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: B.muted,
                      display: 'block',
                      marginBottom: 6,
                    }}
                  >
                    Client name *
                  </label>
                  <input
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. John Smith"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 8,
                      border: `1px solid ${B.borderStrong}`,
                      fontSize: 13,
                      outline: 'none',
                    }}
                  />
                </div>

                {/* Postcode */}
                <div style={{ marginBottom: 16 }}>
                  <label
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: B.muted,
                      display: 'block',
                      marginBottom: 6,
                    }}
                  >
                    Postcode *{' '}
                    <span style={{ fontWeight: 400, color: B.light }}>
                      (used by HMRC to verify identity)
                    </span>
                  </label>
                  <input
                    value={postcode}
                    onChange={(e) => setPostcode(e.target.value.toUpperCase())}
                    placeholder="e.g. TS24 1PA"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 8,
                      border: `1px solid ${postcode.length > 0 && !postcodeValid ? '#FECACA' : B.border}`,
                      fontSize: 13,
                      fontFamily: 'monospace',
                      outline: 'none',
                    }}
                  />
                </div>

                {/* Client email */}
                <div style={{ marginBottom: 16 }}>
                  <label
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: B.muted,
                      display: 'block',
                      marginBottom: 6,
                    }}
                  >
                    Client email *
                  </label>
                  <input
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="client@example.com"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 8,
                      border: `1px solid ${clientEmail.length > 0 && !emailValid ? '#FECACA' : B.border}`,
                      fontSize: 13,
                      outline: 'none',
                    }}
                  />
                </div>

                {/* UTR */}
                <div style={{ marginBottom: 16 }}>
                  <label
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: B.muted,
                      display: 'block',
                      marginBottom: 6,
                    }}
                  >
                    Unique Taxpayer Reference (UTR){' '}
                    <span style={{ fontWeight: 400, color: B.light }}>(optional)</span>
                  </label>
                  <input
                    value={utr}
                    onChange={(e) => setUtr(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit UTR"
                    inputMode="numeric"
                    maxLength={10}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 8,
                      border: `1px solid ${utrClean.length > 0 && !utrValid ? '#FECACA' : B.borderStrong}`,
                      fontSize: 13,
                      fontFamily: 'monospace',
                      letterSpacing: '0.06em',
                      outline: 'none',
                    }}
                  />
                  {utrClean.length > 0 && !utrValid && (
                    <div style={{ fontSize: 11, color: B.red, marginTop: 4 }}>
                      UTR must be exactly 10 digits
                    </div>
                  )}
                </div>

                {/* Defer HMRC invitation */}
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    marginBottom: 20,
                    padding: '12px 14px',
                    background: B.surface,
                    borderRadius: 8,
                    border: `1px solid ${B.borderLight}`,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={deferHmrcInvite}
                    onChange={(e) => setDeferHmrcInvite(e.target.checked)}
                    style={{ marginTop: 2, accentColor: B.primary }}
                  />
                  <span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: B.text, display: 'block' }}>
                      Save without sending HMRC invite
                    </span>
                    <span style={{ fontSize: 11, color: B.muted, lineHeight: 1.5, display: 'block', marginTop: 2 }}>
                      Use for existing clients already authorised with you at HMRC (we check and link
                      them), or to add now and invite later via Resend. We always check for an existing
                      HMRC link first - even if this box is unchecked.
                    </span>
                  </span>
                </label>

                {/* Personal message */}
                {!deferHmrcInvite && (
                  <div style={{ marginBottom: 20 }}>
                    <label
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: B.muted,
                        display: 'block',
                        marginBottom: 6,
                      }}
                    >
                      Personal message to client
                    </label>
                    <textarea
                      value={personalMsg}
                      onChange={(e) => setPersonalMsg(e.target.value)}
                      rows={4}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: 8,
                        border: `1px solid ${B.borderStrong}`,
                        fontSize: 12,
                        lineHeight: 1.6,
                        outline: 'none',
                        resize: 'vertical',
                        fontFamily: 'inherit',
                      }}
                    />
                    <div style={{ fontSize: 10, color: B.light, marginTop: 3 }}>
                      Sent alongside the HMRC invitation. Use {'{name}'} and it will be replaced with
                      the client&apos;s name.
                    </div>
                  </div>
                )}

                {/* Advanced options */}
                <div style={{ marginBottom: 20 }}>
                  <button
                    onClick={() => setShowAdvanced(!showAdvanced)}
                    style={{
                      fontSize: 12,
                      color: B.primary,
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 500,
                    }}
                  >
                    {showAdvanced ? '▾ Hide' : '▸ Show'} advanced options
                  </button>
                  {showAdvanced && (
                    <div
                      style={{
                        marginTop: 12,
                        padding: 16,
                        background: B.surface,
                        borderRadius: 8,
                        border: `1px solid ${B.borderLight}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 14,
                      }}
                    >
                      <div>
                        <label
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: B.muted,
                            display: 'block',
                            marginBottom: 8,
                          }}
                        >
                          Agent type
                        </label>
                        <div style={{ display: 'flex', gap: 10 }}>
                          {[
                            { k: 'main', l: 'Main agent', d: 'Full access' },
                            { k: 'supporting', l: 'Supporting agent', d: 'In-year updates only' },
                          ].map((a) => (
                            <div
                              key={a.k}
                              onClick={() => setAgentType(a.k)}
                              style={{
                                flex: 1,
                                padding: '10px 12px',
                                borderRadius: 8,
                                cursor: 'pointer',
                                border: `1.5px solid ${agentType === a.k ? B.primary : B.border}`,
                                background: agentType === a.k ? B.blueBg : B.white,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <div
                                  style={{
                                    width: 14,
                                    height: 14,
                                    borderRadius: 7,
                                    border: `2px solid ${agentType === a.k ? B.primary : B.xlight}`,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  {agentType === a.k && (
                                    <div
                                      style={{
                                        width: 6,
                                        height: 6,
                                        borderRadius: 3,
                                        background: B.primary,
                                      }}
                                    />
                                  )}
                                </div>
                                <span style={{ fontSize: 12, fontWeight: 600 }}>{a.l}</span>
                              </div>
                              <div
                                style={{
                                  fontSize: 11,
                                  color: B.muted,
                                  marginTop: 3,
                                  paddingLeft: 20,
                                }}
                              >
                                {a.d}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: B.muted,
                            display: 'block',
                            marginBottom: 5,
                          }}
                        >
                          Phone (optional)
                        </label>
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="e.g. 07700 900123"
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: 8,
                            border: `1px solid ${B.borderStrong}`,
                            fontSize: 13,
                            outline: 'none',
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {submitError && (
                  <div
                    style={{
                      marginBottom: 16,
                      padding: '10px 14px',
                      background: B.redBg,
                      border: '1px solid #FECACA',
                      borderRadius: 8,
                      fontSize: 12,
                      color: B.redText,
                      lineHeight: 1.5,
                    }}
                  >
                    {submitError}
                  </div>
                )}

                <div
                  style={{
                    borderTop: `1px solid ${B.border}`,
                    paddingTop: 20,
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: 10,
                  }}
                >
                  <button
                    onClick={handleSubmit}
                    disabled={!formComplete || submitting}
                    style={{
                      padding: '10px 24px',
                      borderRadius: 8,
                      border: 'none',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: formComplete && !submitting ? 'pointer' : 'not-allowed',
                      background: formComplete && !submitting ? B.green : B.xlight,
                      color: formComplete && !submitting ? '#fff' : B.muted,
                      transition: 'all 0.2s',
                      opacity: submitting ? 0.7 : 1,
                    }}
                  >
                    {submitting
                      ? deferHmrcInvite
                        ? 'Saving...'
                        : 'Sending invitation...'
                      : deferHmrcInvite
                        ? 'Add client'
                        : 'Send HMRC invitation'}
                  </button>
                </div>
              </div>
            )}

            {mode === 'single' && sent && sentClient && (
              <div
                style={{
                  background: B.white,
                  borderRadius: 12,
                  border: `1px solid ${B.borderStrong}`,
                  padding: '40px',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 28,
                    background: invitationSent || relationshipLinked ? B.greenBg : B.noticeBg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px',
                    fontSize: 24,
                    border:
                      invitationSent || relationshipLinked
                        ? '2px solid #A7F3D0'
                        : `1px solid ${B.noticeBorder}`,
                  }}
                >
                  {invitationSent || relationshipLinked ? '✓' : '!'}
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
                  {relationshipLinked
                    ? `${sentClient.name} linked - already authorised`
                    : invitationSent
                      ? `Invitation sent to ${sentClient.name}`
                      : invitationDeferred
                        ? `${sentClient.name} added - invite later`
                        : `Client saved (invitation not sent)`}
                </div>
                {relationshipLinked ? (
                  <div
                    style={{
                      fontSize: 13,
                      color: B.muted,
                      lineHeight: 1.6,
                      maxWidth: 420,
                      margin: '0 auto',
                    }}
                  >
                    HMRC already has an active agent relationship for this client. They are marked
                    authorised - open their profile to load businesses, obligations, and accounts.
                  </div>
                ) : invitationSent ? (
                  <>
                    <div
                      style={{
                        fontSize: 13,
                        color: B.muted,
                        lineHeight: 1.6,
                        maxWidth: 400,
                        margin: '0 auto',
                      }}
                    >
                      Your personal message and notification email have been sent to{' '}
                      {sentClient.email}. The client needs to sign in with their Government Gateway
                      credentials to accept the HMRC request.
                    </div>
                    <div
                      style={{
                        marginTop: 16,
                        padding: '12px 16px',
                        background: B.noticeBg,
                        borderRadius: 8,
                        border: `1px solid ${B.noticeBorder}`,
                        fontSize: 12,
                        color: B.noticeText,
                      }}
                    >
                      The invitation expires on {fmtDate(sentClient.invitationExpiresAt)}.
                      You&apos;ll be notified when the client accepts.
                    </div>
                  </>
                ) : (
                  <div
                    style={{
                      marginTop: 4,
                      padding: '14px 16px',
                      background: B.noticeBg,
                      borderRadius: 8,
                      border: `1px solid ${B.noticeBorder}`,
                      fontSize: 13,
                      color: B.noticeText,
                      lineHeight: 1.6,
                      maxWidth: 420,
                      marginLeft: 'auto',
                      marginRight: 'auto',
                      textAlign: 'left',
                    }}
                  >
                    {invitationDeferred ? (
                      <>
                        <strong>{sentClient.name}</strong> is on your client list. No active HMRC
                        relationship was found and no invitation was sent.
                        <p style={{ margin: '10px 0 0', fontSize: 12, color: B.noticeText }}>
                          HMRC data will not load until you send the invite (Resend) and they accept -
                          or until HMRC shows an active relationship for this NINO and postcode.
                        </p>
                      </>
                    ) : (
                      <>
                        <strong>{sentClient.name}</strong> was added to your client list, but the HMRC
                        invitation could not be sent.
                        {sentWarning && (
                          <p style={{ margin: '10px 0 0', fontWeight: 400 }}>{sentWarning}</p>
                        )}
                        <p style={{ margin: '10px 0 0', fontSize: 12, color: B.noticeText }}>
                          No email was sent to the client. Fix the issue above, then use Resend on the
                          pending invitations panel.
                        </p>
                      </>
                    )}
                  </div>
                )}
                <button
                  onClick={resetForm}
                  style={{
                    marginTop: 20,
                    padding: '8px 20px',
                    borderRadius: 8,
                    border: `1px solid ${B.borderStrong}`,
                    background: B.white,
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                    color: B.text,
                  }}
                >
                  Add another client
                </button>
              </div>
            )}

            {mode === 'bulk' && (
                <div
                style={{
                  background: B.white,
                  borderRadius: 12,
                  border: `1px solid ${B.borderStrong}`,
                  boxShadow: B.cardShadow,
                  padding: '22px',
                }}
              >
                <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                  Bulk import clients
                </div>
                <div style={{ fontSize: 14, color: B.muted, marginBottom: 18, lineHeight: 1.55 }}>
                  Upload a CSV file to add multiple clients at once. All rows are validated before
                  any client is created.
                </div>
                <BulkImportTab onSuccess={loadPending} />
              </div>
            )}
          </div>

          {/* Right panel - top-aligned with form because tabs are outside the grid */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Invitations panel */}
            <div
              style={{
                background: B.white,
                borderRadius: 12,
                border: `1px solid ${B.borderStrong}`,
                boxShadow: B.cardShadow,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '13px 16px',
                  borderBottom: `1px solid ${B.borderStrong}`,
                  background: B.surface,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>Invitations</div>
                  <div style={{ fontSize: 13, color: B.muted, marginTop: 2 }}>
                    Pending, expired &amp; declined
                  </div>
                </div>
                {pendingClients.length > 0 && (
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      padding: '3px 11px',
                      borderRadius: 20,
                      background: B.purpleBg,
                      color: B.purpleText,
                      border: '1px solid #C4B5FD',
                    }}
                  >
                    {pendingClients.length}
                  </span>
                )}
              </div>

              {/* Status legend */}
              <div
                style={{
                  padding: '10px 16px',
                  borderBottom: `1px solid ${B.borderStrong}`,
                  display: 'flex',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                {(
                  [
                    { status: 'pending', label: 'Awaiting', bg: B.amberBg, c: B.amberText },
                    { status: 'expired', label: 'Expired', bg: B.surface, c: B.muted },
                    { status: 'rejected', label: 'Declined', bg: B.redBg, c: B.redText },
                    { status: 'deauthorised', label: 'Deauthorised', bg: B.redBg, c: B.redText },
                    { status: 'cancelled', label: 'Cancelled', bg: B.surface, c: B.muted },
                    { status: 'accepted', label: 'Linking', bg: '#EEF2FF', c: '#3730A3' },
                    { status: 'partial-auth', label: 'Linking', bg: '#EEF2FF', c: '#3730A3' },
                  ] as { status: string; label: string; bg: string; c: string }[]
                )
                  .filter((s) => pendingClients.some((c) => c.invitationStatus === s.status))
                  .map((s) => {
                    const count = pendingClients.filter(
                      (c) => c.invitationStatus === s.status
                    ).length
                    return (
                      <span
                        key={s.status}
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          padding: '3px 9px',
                          borderRadius: 10,
                          background: s.bg,
                          color: s.c,
                          border: `1px solid ${s.bg === B.redBg ? '#FCA5A5' : B.borderStrong}`,
                        }}
                      >
                        {count} {s.label}
                      </span>
                    )
                  })}
              </div>

              <div style={{ padding: '6px 16px 14px' }}>
                {resendPanelError && (
                  <div
                    style={{
                      margin: '8px 0',
                      padding: '8px 10px',
                      background: B.redBg,
                      border: '1px solid #FECACA',
                      borderRadius: 6,
                      fontSize: 11,
                      color: B.redText,
                      lineHeight: 1.5,
                    }}
                  >
                    {resendPanelError}
                  </div>
                )}
                {pendingLoading ? (
                  <div
                    style={{ padding: '16px 0', textAlign: 'center', fontSize: 14, color: B.muted }}
                  >
                    Loading...
                  </div>
                ) : pendingLoadError ? (
                  <div style={{ padding: '20px 0', textAlign: 'center' }}>
                    <div style={{ fontSize: 14, color: B.redText, marginBottom: 8 }}>
                      {pendingLoadError}
                    </div>
                    <button
                      type="button"
                      onClick={loadPending}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 6,
                        border: `1px solid ${B.border}`,
                        background: 'transparent',
                        color: B.muted,
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      Retry
                    </button>
                  </div>
                ) : pendingClients.length === 0 ? (
                  <div style={{ padding: '20px 0', textAlign: 'center' }}>
                    <div style={{ fontSize: 20, marginBottom: 6 }}>✓</div>
                    <div style={{ fontSize: 14, color: B.muted }}>
                      All invitations are up to date
                    </div>
                  </div>
                ) : (
                  pendingClients.map((inv, i) => {
                    const badge = invitationBadge(inv)
                    const hint = invitationHint(inv)
                    const linking =
                      inv.invitationStatus === 'accepted' || inv.invitationStatus === 'partial-auth'
                    const canResendNow =
                      !linking && (inv.invitationStatus !== 'pending' || !inv.invitationId)
                    return (
                      <div
                        key={inv.id}
                        style={{
                          padding: '12px 0',
                          borderBottom:
                            i < pendingClients.length - 1 ? `1px solid ${B.borderStrong}` : 'none',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: 8,
                          }}
                        >
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>
                              {inv.name}
                            </div>
                            <div
                              style={{
                                fontSize: 12,
                                fontFamily: 'monospace',
                                color: B.muted,
                                marginBottom: 4,
                              }}
                            >
                              {formatNino(inv.nino)}
                            </div>
                            <div style={{ fontSize: 11, color: B.light, lineHeight: 1.5 }}>
                              {hint}
                            </div>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'flex-end',
                              gap: 6,
                              flexShrink: 0,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: 10,
                                background: badge.bg,
                                color: badge.c,
                                border: `1px solid ${badge.border}`,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {badge.label}
                            </span>
                            {linking ? (
                              <button
                                type="button"
                                onClick={() => navigate(`clients/detail?id=${inv.id}`)}
                                style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  padding: '3px 10px',
                                  borderRadius: 6,
                                  border: `1px solid ${B.border}`,
                                  background: 'transparent',
                                  cursor: 'pointer',
                                  color: B.muted,
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                View client
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={resendingId === inv.id}
                                onClick={() => handleResend(inv)}
                                style={{
                                  fontSize: 11,
                                  fontWeight: canResendNow ? 600 : 400,
                                  padding: '3px 10px',
                                  borderRadius: 6,
                                  border: `1px solid ${canResendNow ? B.primary : B.border}`,
                                  background: canResendNow ? B.blueBg : 'transparent',
                                  cursor: resendingId === inv.id ? 'not-allowed' : 'pointer',
                                  color: canResendNow ? B.blueText : B.muted,
                                  opacity: resendingId === inv.id ? 0.6 : 1,
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {resendingId === inv.id
                                  ? 'Sending...'
                                  : canResendNow
                                    ? 'Send invite'
                                    : 'Resend'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* How it works */}
            <div
              style={{
                background: B.white,
                borderRadius: 12,
                border: `1px solid ${B.borderStrong}`,
                boxShadow: B.cardShadow,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '13px 16px',
                  borderBottom: `1px solid ${B.borderStrong}`,
                  background: B.surface,
                  fontSize: 16,
                  fontWeight: 700,
                }}
              >
                How the invitation works
              </div>
              <div style={{ padding: '14px 16px' }}>
                {[
                  {
                    n: '1',
                    t: 'You send the invitation',
                    d: 'We create an HMRC authorisation request and send your personal message',
                  },
                  {
                    n: '2',
                    t: 'Client receives email',
                    d: "They get your message plus a separate link from HMRC's Government Gateway",
                  },
                  {
                    n: '3',
                    t: 'Client accepts',
                    d: 'They sign in and confirm. You get notified instantly.',
                  },
                  {
                    n: '4',
                    t: 'Client appears on dashboard',
                    d: 'We fetch their business details, obligations, and liabilities',
                  },
                ].map((s, i) => (
                  <div key={i} style={{ display: 'flex', gap: 12, marginBottom: i < 3 ? 14 : 0 }}>
                    <div
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 13,
                        background: B.blueBg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 12,
                        fontWeight: 700,
                        color: B.blueText,
                        flexShrink: 0,
                        border: '1px solid #7DD3FC',
                      }}
                    >
                      {s.n}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{s.t}</div>
                      <div style={{ fontSize: 13, color: B.muted, marginTop: 2, lineHeight: 1.5 }}>
                        {s.d}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
