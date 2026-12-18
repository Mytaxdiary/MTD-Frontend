/**
 * Next.js 15.3+ client instrumentation - runs once in the browser.
 * PostHog stays off when NEXT_PUBLIC_POSTHOG_KEY is empty (local/CI).
 */
import posthog from 'posthog-js'

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com'

if (key) {
  posthog.init(key, {
    api_host: host,
    defaults: '2026-08-30',
    capture_pageview: true,
    capture_pageleave: true,
  })
}
