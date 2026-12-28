'use client'

import Link from 'next/link'
import { useCurrentUser } from '@/components/auth/CurrentUserProvider'
import B from '@/styles/theme'

/**
 * Persistent warning for firm owners until firm name + contact + address are complete.
 * Deep-links to Settings → Firm details.
 */
export default function FirmDetailsBanner() {
  const { user, loading } = useCurrentUser()

  if (loading || !user?.needsFirmDetails || user.role !== 'owner') {
    return null
  }

  return (
    <div
      role="status"
      style={{
        margin: '12px 16px 0',
        padding: '12px 16px',
        borderRadius: 10,
        border: `1px solid ${B.noticeBorder}`,
        background: B.noticeBg,
        color: B.noticeText,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <div style={{ fontSize: 13, lineHeight: 1.45, maxWidth: 640 }}>
        <strong style={{ fontWeight: 700 }}>Complete your firm details.</strong>{' '}
        Add your actual firm name, phone, and address so chase emails and client
        communications look professional.
      </div>
      <Link
        href="/settings?section=firm"
        style={{
          flexShrink: 0,
          padding: '8px 14px',
          borderRadius: 8,
          background: B.primaryBtn,
          color: '#fff',
          fontSize: 12,
          fontWeight: 700,
          textDecoration: 'none',
        }}
      >
        Open firm details
      </Link>
    </div>
  )
}
