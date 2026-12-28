'use client'

import Link from 'next/link'
import { useCurrentUser } from '@/components/auth/CurrentUserProvider'
import B from '@/styles/theme'

/**
 * Staff cannot connect a mailbox. If the firm mailbox is missing, tell them
 * to ask the owner.
 */
export default function StaffMailboxBanner() {
  const { user, loading } = useCurrentUser()

  if (loading || user?.role !== 'staff' || user.firmMailboxConnected !== false) {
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
        <strong style={{ fontWeight: 700 }}>Firm mailbox is not connected.</strong>{' '}
        Ask the firm owner to connect Gmail or Outlook. Client emails cannot be sent until then.
      </div>
      <Link
        href="/settings?section=email"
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
        View email status
      </Link>
    </div>
  )
}
