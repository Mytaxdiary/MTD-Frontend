'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import AuthPageLayout from '@/components/auth/authPageLayout'
import { authService } from '@/services/auth.service'
import { setSessionCookie } from '@/lib/auth/tokenStorage'
import B from '@/styles/theme'

/**
 * Landing page after Nest Google OAuth redirect.
 * Sets the lightweight session cookie, then routes to dashboard or MFA.
 */
function SocialCallbackContent() {
  const router = useRouter()
  const params = useSearchParams()
  const [message, setMessage] = useState('Finishing sign-in…')

  useEffect(() => {
    const social = params.get('social')
    let cancelled = false

    async function run() {
      if (social === 'ok') {
        setSessionCookie('firm')
        router.replace('/dashboard')
        return
      }

      if (social === 'mfa') {
        try {
          const pending = await authService.mfaPending()
          if (cancelled) return
          if (pending.requiresMfa && pending.mfaToken) {
            sessionStorage.setItem('mfa_token', pending.mfaToken)
            sessionStorage.setItem('mfa_audience', 'firm')
            router.replace('/mfa')
            return
          }
        } catch {
          /* fall through */
        }
        setMessage('Could not continue two-step verification. Please sign in again.')
        router.replace('/login?social_error=failed')
        return
      }

      router.replace('/login')
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [params, router])

  return (
    <AuthPageLayout subtitle="Sign in">
      <p style={{ fontSize: 13, color: B.muted, textAlign: 'center' }}>{message}</p>
    </AuthPageLayout>
  )
}

export default function SocialCallbackPage() {
  return (
    <Suspense
      fallback={
        <AuthPageLayout subtitle="Sign in">
          <p style={{ fontSize: 13, color: B.muted, textAlign: 'center' }}>Finishing sign-in…</p>
        </AuthPageLayout>
      }
    >
      <SocialCallbackContent />
    </Suspense>
  )
}
