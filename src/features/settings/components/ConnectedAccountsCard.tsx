'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { authService, type SocialAccountsResponse } from '@/services/auth.service'
import B from '@/styles/theme'

const SOCIAL_ERROR_COPY: Record<string, string> = {
  not_configured: 'That sign-in provider is not set up on the server yet.',
  denied: 'Linking was cancelled.',
  already_linked_other: 'That account is already linked to another user.',
  already_linked: 'A different account for this provider is already linked here.',
  failed: 'Could not link the account. Please try again.',
  invalid_state: 'Link expired. Please try again.',
}

type ProviderKey = 'google' | 'microsoft'

function ProviderRow({
  label,
  linked,
  email,
  configured,
  canUnlink,
  linkHref,
  busy,
  onUnlink,
}: {
  label: string
  linked: boolean
  email: string | null | undefined
  configured: boolean
  canUnlink: boolean
  linkHref: string
  busy: boolean
  onUnlink: () => void
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        flexWrap: 'wrap',
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>{label}</span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: '2px 10px',
              borderRadius: 20,
              background: linked ? B.greenBg : B.surface,
              color: linked ? B.greenText : B.muted,
              border: `1px solid ${linked ? '#A7F3D0' : B.border}`,
            }}
          >
            {linked ? 'Linked' : 'Not linked'}
          </span>
        </div>
        <div style={{ fontSize: 13, color: B.muted, lineHeight: 1.5 }}>
          {linked
            ? email
              ? `Signed in as ${email}`
              : `${label} account linked`
            : configured
              ? `Connect your ${label} account for Continue with ${label}.`
              : `${label} login is not configured on the server yet.`}
        </div>
        {linked && !canUnlink && (
          <div style={{ fontSize: 12, color: B.amberText, marginTop: 8, lineHeight: 1.45 }}>
            This is your only sign-in method. Set a password via Forgot password on the login page
            before unlinking {label}.
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        {!linked && configured && (
          <a
            href={linkHref}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: `1px solid ${B.primary}`,
              background: B.primary,
              color: '#fff',
              fontSize: 13,
              fontWeight: 600,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            Link {label}
          </a>
        )}
        {linked && (
          <button
            type="button"
            onClick={onUnlink}
            disabled={busy || !canUnlink}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: `1px solid ${B.border}`,
              background: 'transparent',
              color: canUnlink ? B.redText : B.muted,
              fontSize: 13,
              fontWeight: 600,
              cursor: busy || !canUnlink ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
              opacity: busy || !canUnlink ? 0.65 : 1,
            }}
          >
            {busy ? 'Unlinking…' : 'Unlink'}
          </button>
        )}
      </div>
    </div>
  )
}

export default function ConnectedAccountsCard() {
  const searchParams = useSearchParams()
  const [data, setData] = useState<SocialAccountsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyProvider, setBusyProvider] = useState<ProviderKey | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await authService.getSocialAccounts()
      setData(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load connected accounts.')
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const linked = searchParams.get('social')
    const socialError = searchParams.get('social_error')
    if (linked === 'linked') {
      setSuccess('Account linked successfully.')
      void load()
    }
    if (socialError) {
      setError(SOCIAL_ERROR_COPY[socialError] ?? SOCIAL_ERROR_COPY.failed)
    }
  }, [searchParams, load])

  const google = data?.providers.find((p) => p.provider === 'google')
  const microsoft = data?.providers.find((p) => p.provider === 'microsoft')

  async function unlink(provider: ProviderKey) {
    const can =
      provider === 'google' ? data?.canUnlinkGoogle : data?.canUnlinkMicrosoft
    if (!can) return
    const label = provider === 'google' ? 'Google' : 'Microsoft'
    const ok = window.confirm(`Unlink ${label} from this account?`)
    if (!ok) return
    setBusyProvider(provider)
    setError(null)
    setSuccess(null)
    try {
      const res =
        provider === 'google'
          ? await authService.unlinkGoogle()
          : await authService.unlinkMicrosoft()
      setSuccess(res.message)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not unlink ${label}.`)
    } finally {
      setBusyProvider(null)
    }
  }

  return (
    <div
      style={{
        background: B.white,
        borderRadius: 12,
        border: `1px solid ${B.border}`,
        boxShadow: B.cardShadow,
        overflow: 'hidden',
      }}
    >
      <div style={{ padding: '14px 20px', borderBottom: `1px solid ${B.border}` }}>
        <div style={{ fontSize: 16, fontWeight: 700 }}>Connected accounts</div>
        <div style={{ fontSize: 13, color: B.muted, marginTop: 4 }}>
          Link Google or Microsoft to sign in faster. You can unlink later if you still have a
          password.
        </div>
      </div>

      <div style={{ padding: '20px' }}>
        {loading ? (
          <div style={{ fontSize: 14, color: B.muted }}>Loading...</div>
        ) : (
          <>
            {success && (
              <div
                style={{
                  marginBottom: 14,
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: B.greenBg,
                  border: '1px solid #A7F3D0',
                  fontSize: 13,
                  color: B.greenText,
                }}
              >
                {success}
              </div>
            )}
            {error && (
              <div
                style={{
                  marginBottom: 14,
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: '#FFF5F5',
                  border: '1px solid #FECACA',
                  fontSize: 13,
                  color: B.redText,
                }}
              >
                {error}
              </div>
            )}

            <ProviderRow
              label="Google"
              linked={Boolean(google)}
              email={google?.email}
              configured={Boolean(data?.googleConfigured)}
              canUnlink={Boolean(data?.canUnlinkGoogle)}
              linkHref={authService.googleLinkUrl('/settings?section=security')}
              busy={busyProvider === 'google'}
              onUnlink={() => void unlink('google')}
            />

            <div style={{ margin: '18px 0', borderTop: `1px solid ${B.border}` }} />

            <ProviderRow
              label="Microsoft"
              linked={Boolean(microsoft)}
              email={microsoft?.email}
              configured={Boolean(data?.microsoftConfigured)}
              canUnlink={Boolean(data?.canUnlinkMicrosoft)}
              linkHref={authService.microsoftLinkUrl('/settings?section=security')}
              busy={busyProvider === 'microsoft'}
              onUnlink={() => void unlink('microsoft')}
            />
          </>
        )}
      </div>
    </div>
  )
}
