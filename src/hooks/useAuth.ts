'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  authService,
  LoginPayload,
  RegisterPayload,
  ForgotPasswordPayload,
  ResetPasswordPayload,
} from '@/services/auth.service'
import { setAccessTokenExpiry, clearAccessTokenExpiry } from '@/lib/auth/accessTokenExpiry'
import { setSessionCookie, clearSessionCookie } from '@/lib/auth/tokenStorage'
import {
  isBillingGateCode,
  parseBillingErrorCode,
  paywallPath,
} from '@/lib/billing/billingErrors'
import { captureEvent, identifyUser, resetAnalytics } from '@/lib/analytics/posthog'

interface AuthState {
  loading: boolean
  error: string | null
}

interface LogoutOptions {
  redirectTo?: string
}

export function useAuth() {
  const router = useRouter()
  const [state, setState] = useState<AuthState>({ loading: false, error: null })

  const setLoading = (loading: boolean) => setState((s) => ({ ...s, loading }))
  const setError = (error: string | null) => setState((s) => ({ ...s, error }))

  const login = useCallback(
    async (payload: LoginPayload) => {
      setLoading(true)
      setError(null)
      try {
        const response = await authService.login(payload)

        if (response.requiresMfa && response.mfaToken) {
          sessionStorage.setItem('mfa_token', response.mfaToken)
          router.push('/mfa')
          return
        }

        setAccessTokenExpiry(response.accessTokenExpiresAt)
        setSessionCookie('firm')
        identifyUser(response.user, { audience: 'firm' })
        captureEvent('user_logged_in', { method: 'password', audience: 'firm' })

        if (!response.user.isEmailVerified) {
          router.push(`/check-email?email=${encodeURIComponent(payload.email)}`)
          return
        }

        const billing = response.user.billingStatus
        if (billing === 'expired' || billing === 'cancelled') {
          router.push(
            paywallPath(
              billing === 'expired' ? 'TRIAL_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
              billing === 'expired'
                ? 'Your free trial has ended. [TRIAL_EXPIRED]'
                : 'A paid subscription is required. [SUBSCRIPTION_REQUIRED]',
            ),
          )
          return
        }

        router.push('/dashboard')
      } catch (err) {
        console.error('Login error:', err)
        const message = err instanceof Error ? err.message : 'Login failed. Please try again.'
        const code = parseBillingErrorCode(message)
        if (code && isBillingGateCode(code)) {
          router.push(paywallPath(code, message))
          return
        }
        setError(message)
      } finally {
        setLoading(false)
      }
    },
    [router]
  )

  const adminLogin = useCallback(
    async (payload: LoginPayload) => {
      setLoading(true)
      setError(null)
      try {
        const response = await authService.adminLogin(payload)

        if (response.requiresMfa && response.mfaToken) {
          sessionStorage.setItem('mfa_token', response.mfaToken)
          sessionStorage.setItem('mfa_audience', 'admin')
          router.push('/mfa')
          return
        }

        setAccessTokenExpiry(response.accessTokenExpiresAt)
        setSessionCookie('admin')
        identifyUser(response.user, { audience: 'admin' })
        captureEvent('user_logged_in', { method: 'password', audience: 'admin' })
        router.push('/admin')
      } catch (err) {
        console.error('Admin login error:', err)
        setError(err instanceof Error ? err.message : 'Login failed. Please try again.')
      } finally {
        setLoading(false)
      }
    },
    [router]
  )

  const register = useCallback(
    async (payload: RegisterPayload) => {
      setLoading(true)
      setError(null)
      try {
        const response = await authService.register(payload)
        setAccessTokenExpiry(response.accessTokenExpiresAt)
        setSessionCookie('firm')
        identifyUser(response.user, { audience: 'firm' })
        captureEvent('user_signed_up', { method: 'password', audience: 'firm' })
        captureEvent('trial_started', { method: 'password', audience: 'firm' })

        if (!response.user.isEmailVerified) {
          router.push(`/check-email?email=${encodeURIComponent(payload.email)}`)
        } else {
          router.push('/dashboard')
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Registration failed. Please try again.')
      } finally {
        setLoading(false)
      }
    },
    [router]
  )

  const forgotPassword = useCallback(async (payload: ForgotPasswordPayload): Promise<boolean> => {
    setLoading(true)
    setError(null)
    try {
      await authService.forgotPassword(payload)
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed. Please try again.')
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  const resetPassword = useCallback(async (payload: ResetPasswordPayload): Promise<boolean> => {
    setLoading(true)
    setError(null)
    try {
      await authService.resetPassword(payload)
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed. Please try again.')
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(
    async (options?: LogoutOptions) => {
      try {
        await authService.logout()
      } catch {
        // Ignore logout API errors — always clear session and redirect
      } finally {
        clearAccessTokenExpiry()
        clearSessionCookie()
        resetAnalytics()
        router.push(options?.redirectTo ?? '/login')
      }
    },
    [router]
  )

  return { ...state, login, adminLogin, register, forgotPassword, resetPassword, logout }
}
