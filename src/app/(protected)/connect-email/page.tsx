'use client'

import EmailSection from '@/features/settings/components/EmailSection'
import B from '@/styles/theme'

export default function ConnectEmailPage() {
  return (
    <div style={{ padding: '28px', maxWidth: 720 }}>
      <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.01em', color: B.text }}>
        Connect your firm mailbox
      </div>
      <p style={{ fontSize: 15, color: B.muted, margin: '8px 0 20px', lineHeight: 1.5 }}>
        Connect Gmail or Outlook before you send emails to clients.      </p>
      <EmailSection />
    </div>
  )
}
