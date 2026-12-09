'use client'

import { useEffect, useRef } from 'react'
import { env } from '@/lib/env'
import B from '@/styles/theme'

declare global {
  interface Window {
    turnstile?: {
      render: (
        element: HTMLElement,
        options: {
          sitekey: string
          callback?: (token: string) => void
          'expired-callback'?: () => void
          'error-callback'?: () => void
          theme?: 'light' | 'dark' | 'auto'
        },
      ) => string
      reset: (widgetId: string) => void
      remove: (widgetId: string) => void
    }
    onTurnstileApiLoad?: () => void
  }
}

type Props = {
  onToken: (token: string | null) => void
  /** Increment to force widget reset (e.g. after failed login). */
  resetSignal?: number
}

let turnstileScriptPromise: Promise<void> | null = null

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  if (turnstileScriptPromise) return turnstileScriptPromise

  turnstileScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile]')
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Turnstile script failed')))
      if (window.turnstile) resolve()
      return
    }

    window.onTurnstileApiLoad = () => resolve()
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileApiLoad'
    script.async = true
    script.defer = true
    script.dataset.turnstile = '1'
    script.onerror = () => reject(new Error('Turnstile script failed'))
    document.head.appendChild(script)
  })

  return turnstileScriptPromise
}

/**
 * Cloudflare Turnstile widget for email/password auth forms.
 * Renders nothing when NEXT_PUBLIC_TURNSTILE_SITE_KEY is empty.
 */
export default function TurnstileWidget({ onToken, resetSignal = 0 }: Props) {
  const siteKey = env.turnstileSiteKey
  const containerRef = useRef<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken

  useEffect(() => {
    if (!siteKey || !containerRef.current) return

    let cancelled = false

    void (async () => {
      try {
        await loadTurnstileScript()
        if (cancelled || !containerRef.current || !window.turnstile) return

        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current)
          } catch {
            /* ignore */
          }
          widgetIdRef.current = null
          containerRef.current.innerHTML = ''
        }

        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          callback: (token) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(null),
          'error-callback': () => onTokenRef.current(null),
        })
      } catch {
        onTokenRef.current(null)
      }
    })()

    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch {
          /* ignore */
        }
        widgetIdRef.current = null
      }
    }
  }, [siteKey, resetSignal])

  if (!siteKey) return null

  return (
    <div style={{ marginBottom: 16 }}>
      <div ref={containerRef} />
      <div style={{ fontSize: 11, color: B.light, marginTop: 6 }}>
        Protected by Cloudflare Turnstile
      </div>
    </div>
  )
}

export function isTurnstileConfigured(): boolean {
  return Boolean(env.turnstileSiteKey)
}
