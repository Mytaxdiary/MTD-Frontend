'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useMemo, useState } from 'react'
import { validateLoginForm } from '@/validations/auth'
import B from '@/styles/theme'
import AuthPageLayout from '@/components/auth/authPageLayout'
import SSOPlaceholder from '@/components/auth/ssoPlaceholder'
import TurnstileWidget, { isTurnstileConfigured } from '@/components/auth/TurnstileWidget'
import FormField from '@/components/ui/formField'
import { authInputStyle } from '@/lib/helpers/inputStyles'
import { useAuth } from '@/hooks/useAuth'

const SOCIAL_ERROR_COPY: Record<string, string> = {
  not_linked:
    'This social account could not be matched. Try again, or create an account with email/password.',
  not_configured: 'That social sign-in option is not set up on the server yet.',
  denied: 'Social sign-in was cancelled.',
  inactive: 'This account is inactive. Please contact support.',
  deactivated_firm: 'This firm account has been deactivated. Please contact support.',
  admin_not_allowed: 'Platform admins must use the admin sign-in page.',
  already_linked_other: 'That social account is already linked to another user.',
  already_linked: 'A different social account for this provider is already linked to this user.',
  email_unverified: 'Please use a verified email address with Google or Microsoft.',
  trial_domain_used:
    'A free trial was already used for this email domain. Please subscribe or contact support.',
  conflict: 'Could not create or sign in with that social account. Try email/password instead.',
  invalid_state: 'Social sign-in expired. Please try again.',
  failed: 'Social sign-in failed. Please try again.',
}

function LoginPageContent() {
  const { login, loading, error: apiError } = useAuth()
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaError, setCaptchaError] = useState('')
  const [captchaReset, setCaptchaReset] = useState(0)
  const captchaRequired = isTurnstileConfigured()

  const socialError = useMemo(() => {
    const code = searchParams.get('social_error')
    if (!code) return null
    return SOCIAL_ERROR_COPY[code] ?? SOCIAL_ERROR_COPY.failed
  }, [searchParams])

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = validateLoginForm(email, password)
    if (Object.keys(e).length) {
      setErrors(e)
      return
    }
    if (captchaRequired && !captchaToken) {
      setCaptchaError('Please complete the CAPTCHA')
      return
    }
    setCaptchaError('')
    await login({
      email,
      password,
      ...(captchaToken ? { captchaToken } : {}),
    })
    setCaptchaReset((n) => n + 1)
    setCaptchaToken(null)
  }

  const bannerError = socialError || apiError

  return (
    <AuthPageLayout
      subtitle="Sign in to your agent account"
      footerContent={
        <>
          Don&#39;t have an account?{' '}
          <Link
            href="/register"
            style={{ color: B.link, fontWeight: 600, fontSize: 13, textDecoration: 'none' }}
          >
            Create account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        {bannerError && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 7,
              background: '#FFF5F5',
              border: '1px solid #FECACA',
              marginBottom: 16,
              fontSize: 13,
              color: B.redText,
            }}
          >
            {bannerError}
          </div>
        )}

        <FormField label="Email address" error={errors.email} mb={18}>
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setErrors((p) => ({ ...p, email: undefined }))
            }}
            placeholder="jane@walkerco.co.uk"
            style={authInputStyle(errors.email)}
          />
        </FormField>

        <FormField label="Password" error={errors.password} mb={8}>
          <input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setErrors((p) => ({ ...p, password: undefined }))
            }}
            placeholder="••••••••"
            style={authInputStyle(errors.password)}
          />
        </FormField>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
          <Link
            href="/forgot-password"
            style={{ fontSize: 12, color: B.link, fontWeight: 500, textDecoration: 'none' }}
          >
            Forgot password?
          </Link>
        </div>

        <TurnstileWidget
          resetSignal={captchaReset}
          onToken={(token) => {
            setCaptchaToken(token)
            if (token) setCaptchaError('')
          }}
        />
        {captchaError && (
          <div style={{ fontSize: 12, color: B.redText, marginBottom: 12 }}>{captchaError}</div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%',
            padding: '11px',
            borderRadius: 8,
            border: 'none',
            background: loading ? B.xlight : B.primary,
            color: loading ? B.muted : '#fff',
            fontSize: 13,
            fontWeight: 700,
            cursor: loading ? 'not-allowed' : 'pointer',
            transition: 'all 0.15s',
            letterSpacing: '0.01em',
          }}
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <SSOPlaceholder dividerText="or continue with" />
    </AuthPageLayout>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginPageContent />
    </Suspense>
  )
}
