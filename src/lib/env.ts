/**
 * Typed environment variable access.
 *
 * IMPORTANT: Next.js only inlines NEXT_PUBLIC_ vars at build time when accessed
 * as static string literals (process.env.NEXT_PUBLIC_FOO).
 * Dynamic access like process.env[key] does NOT work client-side - always use
 * direct property references below.
 */

export const env = {
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? 'My Tax Diary',
  appEnv: process.env.NEXT_PUBLIC_APP_ENV ?? 'development',
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? '',
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? '',
  gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '',
  /** Cal.com demo booking URL. Empty = Contact form only. */
  demoBookingUrl: process.env.NEXT_PUBLIC_DEMO_BOOKING_URL ?? '',
  /** Cloudflare Turnstile site key (public). Empty = CAPTCHA widget hidden. */
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '',
  /** PostHog project token (public). Empty = analytics disabled. */
  posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY ?? '',
  /** PostHog ingestion host (EU default). */
  posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com',
} as const
