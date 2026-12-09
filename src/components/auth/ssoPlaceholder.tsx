'use client'

import { authService } from '@/services/auth.service'
import B from '@/styles/theme'

export default function SSOPlaceholder({
  dividerText = 'or continue with',
  returnPath = '/dashboard',
  mode = 'login',
}: {
  dividerText?: string
  /** Safe relative path after social success (Nest stores it on the OAuth transaction). */
  returnPath?: string
  mode?: 'login' | 'register'
}) {
  const btnStyle: React.CSSProperties = {
    flex: 1,
    padding: '10px 14px',
    borderRadius: 8,
    border: `1px solid ${B.border}`,
    background: B.white,
    fontSize: 13,
    fontWeight: 600,
    color: B.text,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    textDecoration: 'none',
  }

  const hint =
    mode === 'register'
      ? 'Create your firm with Google in one click. You can finish firm details after signup.'
      : 'New firms, existing users, and invited staff can use Google.'

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
        <div style={{ flex: 1, height: 1, background: B.border }} />
        <span style={{ fontSize: 11, color: B.light, fontWeight: 500, whiteSpace: 'nowrap' }}>
          {dividerText}
        </span>
        <div style={{ flex: 1, height: 1, background: B.border }} />
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <a href={authService.googleLoginUrl(returnPath)} style={btnStyle}>
          <span style={{ fontSize: 15, fontWeight: 700 }}>G</span> Continue with Google
        </a>
        {/* Microsoft paused (Farhan): no MyTaxDiary Microsoft/Entra account yet — re-enable later
        <a href={authService.microsoftLoginUrl(returnPath)} style={btnStyle}>
          <span style={{ fontSize: 14 }}>⊞</span> Microsoft
        </a>
        */}
      </div>
      <div style={{ textAlign: 'center', marginTop: 10, fontSize: 11, color: B.light, lineHeight: 1.45 }}>
        {hint}
      </div>
    </>
  )
}
