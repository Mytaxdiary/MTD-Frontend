'use client'
import B from '@/styles/theme'

export type SectionKey =
  | 'firm'
  | 'hmrc'
  | 'email'
  | 'customers'
  | 'sandbox-invitations'
  | 'team'
  | 'notifications'
  | 'chase'
  | 'security'
  | 'billing'
  | 'data-privacy'

export const SETTINGS_NAV: { k: SectionKey; l: string; i: string }[] = [
  { k: 'firm', l: 'Firm details', i: '⊡' },
  { k: 'hmrc', l: 'HMRC connection', i: '⟷' },
  { k: 'email', l: 'Email connection', i: '✉' },
  { k: 'customers', l: 'Customer management', i: '◉' },
  { k: 'sandbox-invitations', l: 'Sandbox invitations', i: '▤' },
  { k: 'team', l: 'Team', i: '☷' },
  { k: 'notifications', l: 'Notifications', i: '⊙' },
  { k: 'chase', l: 'Chase settings', i: '↻' },
  { k: 'security', l: 'Account & security', i: '⊛' },
  { k: 'billing', l: 'Plan & billing', i: '◇' },
  { k: 'data-privacy', l: 'Data & Privacy', i: '⊕' },
]

interface Props {
  active: SectionKey
  onChange: (k: SectionKey) => void
  sections?: { k: SectionKey; l: string; i: string }[]
}

// WCAG 4.1.2 - use <button> so items are keyboard-reachable (Tab + Enter/Space).
// WCAG 1.4.3 - active text: B.text (#0F172A) on B.white (#FFFFFF) → 19.1:1 ✓
//              inactive text: B.muted (#64748B) on transparent/surface → 4.6:1 ✓
export default function SettingsSidebar({
  active,
  onChange,
  sections = SETTINGS_NAV,
}: Props) {
  return (
    <nav aria-label="Settings navigation">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {sections.map((s) => (
          <button
            key={s.k}
            type="button"
            className="settings-nav-item"
            onClick={() => onChange(s.k)}
            aria-current={active === s.k ? 'page' : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '11px 14px',
              borderRadius: 8,
              cursor: 'pointer',
              background: active === s.k ? B.white : 'transparent',
              border: `1px solid ${active === s.k ? B.borderStrong : 'transparent'}`,
              boxShadow: active === s.k ? B.cardShadow : 'none',
              fontSize: 15,
              fontWeight: active === s.k ? 600 : 400,
              color: active === s.k ? B.text : B.muted,
              width: '100%',
              textAlign: 'left',
              transition: 'background 0.1s, color 0.1s',
            }}
          >
            <span style={{ fontSize: 14, opacity: 0.7 }} aria-hidden="true">
              {s.i}
            </span>
            {s.l}
          </button>
        ))}
      </div>
    </nav>
  )
}
