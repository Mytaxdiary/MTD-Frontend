'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useMemo, useState } from 'react'
import { validateRegisterForm } from '@/validations/auth'
import B from '@/styles/theme'
import AuthPageLayout from '@/components/auth/authPageLayout'
import SSOPlaceholder from '@/components/auth/ssoPlaceholder'
import TurnstileWidget, { isTurnstileConfigured } from '@/components/auth/TurnstileWidget'
import FormField from '@/components/ui/formField'
import { authInputStyle } from '@/lib/helpers/inputStyles'
import { useAuth } from '@/hooks/useAuth'
import { parseBillingErrorCode } from '@/lib/billing/billingErrors'
import { getPaywallCopy } from '@/lib/billing/billingCopy'

interface FormFields {
  firstName: string
  lastName: string
  practiceName: string
  email: string
  password: string
}

type FormErrors = Partial<Record<keyof FormFields, string>>

const SOCIAL_ERROR_COPY: Record<string, string> = {
  email_unverified: 'Please use a verified Google or Microsoft email address.',
  trial_domain_used:
    'A free trial was already used for this email domain. Please subscribe or contact support.',
  conflict: 'Could not create an account with this social email. Try email signup instead.',
  admin_not_allowed: 'Platform admins must use the admin sign-in page.',
  denied: 'Social sign-up was cancelled.',
  not_configured: 'That social sign-in option is not set up on the server yet.',
  failed: 'Social sign-up failed. Please try again.',
}

function RegisterPageContent() {
  const { register, loading, error: apiError } = useAuth()
  const searchParams = useSearchParams()
  const [form, setForm] = useState<FormFields>({
    firstName: '',
    lastName: '',
    practiceName: '',
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaError, setCaptchaError] = useState('')
  const [captchaReset, setCaptchaReset] = useState(0)
  const captchaRequired = isTurnstileConfigured()

  const socialError = useMemo(() => {
    const code = searchParams.get('social_error')
    if (!code) return null
    return SOCIAL_ERROR_COPY[code] ?? SOCIAL_ERROR_COPY.failed
  }, [searchParams])

  const set = (key: keyof FormFields) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((p) => ({ ...p, [key]: e.target.value }))
    setErrors((p) => ({ ...p, [key]: undefined }))
  }

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = validateRegisterForm(form)
    if (Object.keys(e).length) {
      setErrors(e)
      return
    }
    if (captchaRequired && !captchaToken) {
      setCaptchaError('Please complete the CAPTCHA')
      return
    }
    setCaptchaError('')
    await register({
      ...form,
      ...(captchaToken ? { captchaToken } : {}),
    })
    setCaptchaReset((n) => n + 1)
    setCaptchaToken(null)
  }

  const domainBlocked = parseBillingErrorCode(apiError) === 'TRIAL_DOMAIN_USED'
  const domainCopy = getPaywallCopy('TRIAL_DOMAIN_USED')
  const bannerError = socialError || (domainBlocked ? null : apiError)

  return (
    <AuthPageLayout
      subtitle={domainBlocked ? domainCopy.title : 'Create your agent account'}
      maxWidth={460}
      footerContent={
        <>
          Already have an account?{' '}
          <Link
            href="/login"
            style={{ color: B.link, fontWeight: 600, fontSize: 13, textDecoration: 'none' }}
          >
            Sign in
          </Link>
        </>
      }
    >
      {bannerError && !domainBlocked && (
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
      {domainBlocked ? (
        <div>
          <p style={{ margin: '0 0 14px', fontSize: 14, color: B.muted, lineHeight: 1.6 }}>
            {domainCopy.detail}
          </p>
          <ul
            style={{
              margin: '0 0 18px',
              padding: '0 0 0 18px',
              fontSize: 13.5,
              color: B.text,
              lineHeight: 1.55,
            }}
          >
            {domainCopy.bullets.map((b) => (
              <li key={b} style={{ marginBottom: 6 }}>
                {b}
              </li>
            ))}
          </ul>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Link
              href={domainCopy.primaryHref}
              style={{
                display: 'inline-block',
                padding: '11px 18px',
                borderRadius: 8,
                background: B.primary,
                color: '#fff',
                fontSize: 13,
                fontWeight: 700,
                textDecoration: 'none',
                textAlign: 'center',
              }}
            >
              {domainCopy.primaryLabel}
            </Link>
            <Link
              href={domainCopy.secondaryHref}
              style={{
                display: 'inline-block',
                padding: '11px 18px',
                borderRadius: 8,
                background: B.white,
                color: B.navy,
                border: `1px solid ${B.border}`,
                fontSize: 13,
                fontWeight: 700,
                textDecoration: 'none',
                textAlign: 'center',
              }}
            >
              {domainCopy.secondaryLabel}
            </Link>
          </div>
        </div>
      ) : (
      <form onSubmit={handleSubmit} noValidate>
        {apiError && (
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
            {apiError}
          </div>
        )}

        {/* First Name + Last Name */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18 }}>
          <div>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: B.muted,
                display: 'block',
                marginBottom: 6,
              }}
            >
              First name
            </label>
            <input
              type="text"
              value={form.firstName}
              onChange={set('firstName')}
              placeholder="Jane"
              style={authInputStyle(errors.firstName)}
            />
            {errors.firstName && (
              <div style={{ fontSize: 11, color: B.redText, marginTop: 4 }}>{errors.firstName}</div>
            )}
          </div>
          <div>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: B.muted,
                display: 'block',
                marginBottom: 6,
              }}
            >
              Last name
            </label>
            <input
              type="text"
              value={form.lastName}
              onChange={set('lastName')}
              placeholder="Walker"
              style={authInputStyle(errors.lastName)}
            />
            {errors.lastName && (
              <div style={{ fontSize: 11, color: B.redText, marginTop: 4 }}>{errors.lastName}</div>
            )}
          </div>
        </div>

        <FormField label="Practice name" error={errors.practiceName} mb={18}>
          <input
            type="text"
            value={form.practiceName}
            onChange={set('practiceName')}
            placeholder="Walker & Co Accountants"
            style={authInputStyle(errors.practiceName)}
          />
        </FormField>

        <FormField label="Email address" error={errors.email} mb={18}>
          <input
            type="email"
            value={form.email}
            onChange={set('email')}
            placeholder="jane@walkerco.co.uk"
            style={authInputStyle(errors.email)}
          />
        </FormField>

        <FormField label="Password" error={errors.password} mb={20}>
          <input
            type="password"
            value={form.password}
            onChange={set('password')}
            placeholder="At least 8 characters"
            style={authInputStyle(errors.password)}
          />
        </FormField>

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
          {loading ? 'Creating account…' : 'Start free trial'}
        </button>
        <p
          style={{
            margin: '12px 0 0',
            fontSize: 12,
            color: B.muted,
            textAlign: 'center',
            lineHeight: 1.5,
          }}
        >
          7-day free trial · no card required
        </p>
      </form>
      )}

      {!domainBlocked && (
        <SSOPlaceholder dividerText="or sign up with" mode="register" returnPath="/dashboard" />
      )}
    </AuthPageLayout>
  )
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterPageContent />
    </Suspense>
  )
}
