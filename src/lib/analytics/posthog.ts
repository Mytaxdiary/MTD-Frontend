import posthog from 'posthog-js'
import { env } from '@/lib/env'
import type { AuthUser } from '@/services/auth.service'

function isEnabled(): boolean {
  return typeof window !== 'undefined' && Boolean(env.posthogKey)
}

/** Link browser events to a known firm/admin user. No-op when PostHog key is unset. */
export function identifyUser(
  user: AuthUser,
  extras?: { audience?: 'firm' | 'admin' },
): void {
  if (!isEnabled()) return
  posthog.identify(user.id, {
    email: user.email,
    name: user.name,
    role: user.role ?? undefined,
    firm_name: user.firmName || undefined,
    tenant_id: user.tenantId ?? undefined,
    billing_status: user.billingStatus ?? undefined,
    audience: extras?.audience ?? (user.role === 'admin' ? 'admin' : 'firm'),
  })
}

/** Clear identity on logout so the next visitor is not merged. */
export function resetAnalytics(): void {
  if (!isEnabled()) return
  posthog.reset()
}

export function captureEvent(
  event: string,
  properties?: Record<string, string | number | boolean | null | undefined>,
): void {
  if (!isEnabled()) return
  posthog.capture(event, properties)
}

export type MarketingCta =
  | 'start_free_trial'
  | 'book_demo'
  | 'contact'
  | 'sign_in'

/** Classify marketing / auth CTA links for funnel events. */
export function classifyMarketingCta(
  href: string,
  linkText?: string,
): MarketingCta | null {
  const raw = href.trim()
  if (!raw || raw.startsWith('#')) return null

  let url: URL
  try {
    url = new URL(raw, typeof window !== 'undefined' ? window.location.href : 'https://mytaxdiary.co.uk')
  } catch {
    return null
  }

  const path = url.pathname.toLowerCase()
  const host = url.hostname.toLowerCase()
  const text = (linkText || '').replace(/\s+/g, ' ').trim().toLowerCase()

  if (path.includes('/register') || text.includes('free trial') || text.includes('start your trial')) {
    return 'start_free_trial'
  }
  if (
    host.includes('cal.com') ||
    text.includes('book a demo') ||
    text.includes('book demo')
  ) {
    return 'book_demo'
  }
  if (path.includes('/contact')) {
    return text.includes('book') ? 'book_demo' : 'contact'
  }
  if (path.includes('/login') || text === 'sign in') return 'sign_in'
  if (url.protocol === 'mailto:' && decodeURIComponent(url.pathname).toLowerCase().includes('info@mytaxdiary')) {
    return 'contact'
  }

  return null
}

export function captureMarketingCta(
  cta: MarketingCta,
  extras?: { href?: string; location?: string },
): void {
  captureEvent('marketing_cta_clicked', {
    cta,
    href: extras?.href,
    location: extras?.location ?? (typeof window !== 'undefined' ? window.location.pathname : undefined),
  })
}
