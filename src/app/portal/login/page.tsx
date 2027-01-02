'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import portalService from '@/services/portal.service'
import { setPortalSessionCookie } from '@/lib/auth/portalTokenStorage'
import B from '@/styles/theme'
import LegalFooter from '@/components/ui/LegalFooter'
import TurnstileWidget, { isTurnstileConfigured } from '@/components/auth/TurnstileWidget'

export default function PortalLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mfaToken, setMfaToken] = useState<string | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaError, setCaptchaError] = useState('')
  const [captchaReset, setCaptchaReset] = useState(0)
  const captchaRequired = isTurnstileConfigured()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setCaptchaError('')
    setLoading(true)
    try {
      if (mfaToken) {
        const clean = mfaCode.replace(/\D/g, '')
        if (clean.length !== 6) {
          setError('Enter the 6-digit code from your authenticator app.')
          return
        }
        await portalService.verifyMfa(mfaToken, clean)
        setPortalSessionCookie()
        router.push('/portal/dashboard')
        return
      }

      if (captchaRequired && !captchaToken) {
        setCaptchaError('Please complete the CAPTCHA')
        return
      }

      const result = await portalService.login(email, password, captchaToken ?? undefined)
      if (result.requiresMfa && result.mfaToken) {
        setMfaToken(result.mfaToken)
        return
      }
      setPortalSessionCookie()
      router.push('/portal/dashboard')
    } catch (err: unknown) {
      const apiMessage =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { message?: unknown } } }).response?.data?.message ===
          'string'
          ? (err as { response: { data: { message: string } } }).response.data.message
          : ''
      setError(
        apiMessage ||
          (mfaToken
            ? 'Invalid code. Please try again.'
            : 'Invalid email or password. Please try again.')
      )
      if (!mfaToken) {
        setCaptchaReset((n) => n + 1)
        setCaptchaToken(null)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 440, margin: '48px auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 52,
            height: 52,
            borderRadius: 14,
            background: '#1E3A5F',
            marginBottom: 16,
            fontSize: 24,
          }}
        >
          🔒
        </div>
        <h1 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 800, color: B.text }}>
          {mfaToken ? 'Enter authenticator code' : 'Sign in to your portal'}
        </h1>
        <p style={{ margin: 0, fontSize: 15, color: B.muted }}>
          {mfaToken
            ? 'Open your authenticator app and enter the 6-digit code.'
            : 'View your tax submissions and messages from your accountant.'}
        </p>
      </div>

      <div
        style={{
          background: B.white,
          borderRadius: 14,
          border: `1px solid ${B.border}`,
          padding: '32px 32px',
          boxShadow: B.cardShadow,
        }}
      >
        <form onSubmit={handleSubmit}>
          {!mfaToken ? (
            <>
              <div style={{ marginBottom: 18 }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: 14,
                    fontWeight: 600,
                    color: B.text,
                    marginBottom: 7,
                  }}
                >
                  Email address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  style={inputStyle}
                  placeholder="you@example.com"
                />
              </div>

              <div style={{ marginBottom: 26 }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: 14,
                    fontWeight: 600,
                    color: B.text,
                    marginBottom: 7,
                  }}
                >
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  style={inputStyle}
                  placeholder="Enter your password"
                />
              </div>

              <TurnstileWidget
                resetSignal={captchaReset}
                onToken={(token) => {
                  setCaptchaToken(token)
                  if (token) setCaptchaError('')
                }}
              />
              {captchaError && (
                <div style={{ fontSize: 12, color: B.redText, marginBottom: 12 }}>
                  {captchaError}
                </div>
              )}
            </>
          ) : (
            <div style={{ marginBottom: 26 }}>
              <label
                style={{
                  display: 'block',
                  fontSize: 14,
                  fontWeight: 600,
                  color: B.text,
                  marginBottom: 7,
                }}
              >
                Authenticator code
              </label>
              <input
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                style={{ ...inputStyle, letterSpacing: '0.16em', fontSize: 18 }}
                placeholder="123456"
              />
            </div>
          )}

          {error && (
            <div
              style={{
                background: B.redBg,
                border: `1px solid #FECACA`,
                borderRadius: 9,
                padding: '11px 16px',
                fontSize: 14,
                color: B.redText,
                marginBottom: 20,
                fontWeight: 500,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '13px 0',
              background: loading ? B.muted : '#1E3A5F',
              color: '#fff',
              border: 'none',
              borderRadius: 9,
              fontSize: 15,
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
              letterSpacing: '0.1px',
            }}
          >
            {loading ? 'Please wait…' : mfaToken ? 'Verify and continue' : 'Sign in'}
          </button>

          {mfaToken && (
            <button
              type="button"
              onClick={() => {
                setMfaToken(null)
                setMfaCode('')
                setError('')
              }}
              style={{
                width: '100%',
                marginTop: 10,
                padding: '10px 0',
                background: 'transparent',
                border: 'none',
                color: B.muted,
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              Back to email and password
            </button>
          )}
        </form>
      </div>
      <LegalFooter />
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  padding: '11px 14px',
  borderRadius: 9,
  border: `1.5px solid #CBD5E1`,
  fontSize: 15,
  outline: 'none',
  boxSizing: 'border-box',
  color: '#0F172A',
  background: '#fff',
}
