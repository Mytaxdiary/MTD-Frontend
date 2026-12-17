'use client'

import { useEffect } from 'react'
import { captureMarketingCta, classifyMarketingCta } from '@/lib/analytics/posthog'

/**
 * Captures marketing CTA clicks (trial / demo / contact) via event delegation.
 * Covers React headers and static HTML bodies (home/features/pricing).
 */
export default function MarketingCtaTracker() {
  useEffect(() => {
    function onClick(ev: MouseEvent) {
      const target = ev.target
      if (!(target instanceof Element)) return
      const anchor = target.closest('a')
      if (!anchor) return
      const href = anchor.getAttribute('href')
      if (!href) return

      const cta = classifyMarketingCta(href, anchor.textContent || undefined)
      if (!cta) return

      captureMarketingCta(cta, {
        href,
        location: window.location.pathname,
      })
    }

    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  return null
}
