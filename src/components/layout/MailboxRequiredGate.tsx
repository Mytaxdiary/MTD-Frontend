'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useCurrentUser } from '@/components/auth/CurrentUserProvider'

const ALLOWED_WITHOUT_MAILBOX = ['/connect-email', '/settings']

function isAllowedWithoutMailbox(pathname: string): boolean {
  return ALLOWED_WITHOUT_MAILBOX.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

/**
 * Owners must connect the firm mailbox before using the rest of the app.
 * Staff can continue; client emails still need the firm mailbox on the backend.
 */
export default function MailboxRequiredGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useCurrentUser()
  const pathname = usePathname()
  const router = useRouter()
  const mustConnect = !loading && user?.role === 'owner' && user.needsMailboxConnection === true

  useEffect(() => {
    if (!mustConnect) return
    if (isAllowedWithoutMailbox(pathname)) return
    router.replace('/connect-email')
  }, [mustConnect, pathname, router])

  useEffect(() => {
    if (loading || user?.role !== 'owner') return
    if (user.needsMailboxConnection) return
    if (pathname === '/connect-email') router.replace('/dashboard')
  }, [loading, user, pathname, router])

  if (mustConnect && !isAllowedWithoutMailbox(pathname)) {
    return (
      <div style={{ padding: 40, fontSize: 14, color: '#64748B' }}>
        Connect Gmail or Outlook to continue…
      </div>
    )
  }

  return <>{children}</>
}
