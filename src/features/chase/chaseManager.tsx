'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  chaseTemplatesService,
  type ChaseTemplateRecord,
  type CreateChaseTemplatePayload,
} from '@/services/chaseTemplates.service'
import {
  chaseGreetingName,
  chaseService,
  renderTemplate,
  type ChaseClientRecord,
} from '@/services/chase.service'
import { useCurrentUser } from '@/components/auth/CurrentUserProvider'
import { usePermissions } from '@/hooks/usePermissions'
import InfoTooltip from '@/components/ui/InfoTooltip'
import Tooltip from '@/components/ui/Tooltip'
import { emailConnectionService } from '@/services/email-connection.service'
import ChaseModeSelect, { normalizeChaseMode } from '@/features/clients/ChaseModeSelect'
import B from '@/styles/theme'

/** Shared card chrome so every panel on this screen reads at the same weight. */
const CARD: React.CSSProperties = {
  background: B.white,
  borderRadius: 12,
  border: `1px solid ${B.borderStrong}`,
  boxShadow: B.cardShadow,
  overflow: 'hidden',
}

const CARD_HEADER: React.CSSProperties = {
  padding: '13px 18px',
  borderBottom: `1px solid ${B.borderStrong}`,
  background: B.surface,
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 10,
}

const FIELD_LABEL: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  color: B.muted,
  marginBottom: 6,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
}

const ResponseBadge = ({ status }: { status: string }) => {
  const m: Record<string, { bg: string; c: string; b: string; l: string }> = {
    'no-response': { bg: B.redBg, c: B.redText, b: '#FCA5A5', l: 'No response' },
    opened: { bg: B.amberBg, c: B.amberText, b: '#FCD34D', l: 'Opened' },
    responded: { bg: B.greenBg, c: B.greenText, b: '#6EE7B7', l: 'Responded' },
    sent: { bg: B.blueBg, c: B.blueText, b: '#7DD3FC', l: 'Sent' },
    bounced: { bg: B.redBg, c: B.redText, b: '#FCA5A5', l: 'Bounced' },
    'not-started': { bg: B.surface, c: B.muted, b: B.borderStrong, l: 'Not chased' },
  }
  const s = m[status] ?? { bg: B.surface, c: B.muted, b: B.borderStrong, l: status }
  return (
    <span
      style={{
        fontSize: 13,
        fontWeight: 700,
        padding: '4px 12px',
        borderRadius: 20,
        background: s.bg,
        color: s.c,
        border: `1px solid ${s.b}`,
        whiteSpace: 'nowrap',
      }}
    >
      {s.l}
    </span>
  )
}

type EditMode = 'edit' | 'new' | null

export default function ChaseManager({
  navigate = () => {},
}: {
  navigate?: (route: string) => void
}) {
  const { user } = useCurrentUser()
  const { canManageTemplates, isOwner } = usePermissions()
  const router = useRouter()
  const searchParams = useSearchParams()
  const preselectApplied = useRef(false)

  /* ── client list state (server-driven search / filter / sort / page) ── */
  const [chaseClients, setChaseClients] = useState<ChaseClientRecord[]>([])
  const [clientsLoading, setClientsLoading] = useState(true)
  const [clientsError, setClientsError] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [quarterFilter, setQuarterFilter] = useState('all')
  const [sortBy, setSortBy] = useState<'quarter' | 'deadline' | 'name'>('deadline')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalClients, setTotalClients] = useState(0)
  const pageLimit = 5

  const [selected, setSelected] = useState(new Set<string>())
  const [sending, setSending] = useState(false)
  // `sent` removed - we reload clients after send instead of local optimistic state
  const [sendError, setSendError] = useState<string | null>(null)
  const [preselectNote, setPreselectNote] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState('all')
  const [chaseModeFilter, setChaseModeFilter] = useState<'all' | 'auto' | 'manual'>('all')
  const [emailConnected, setEmailConnected] = useState<boolean | null>(null)

  /* ── template state ── */
  const [templates, setTemplates] = useState<ChaseTemplateRecord[]>([])
  const [templatesLoading, setTemplatesLoading] = useState(true)
  const [templatesError, setTemplatesError] = useState<string | null>(null)

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null)
  const [editMode, setEditMode] = useState<EditMode>(null)
  const [editName, setEditName] = useState('')
  const [editType, setEditType] = useState('general')
  const [editSubject, setEditSubject] = useState('')
  const [editBody, setEditBody] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    emailConnectionService
      .getStatus()
      .then((s) => {
        if (!cancelled) setEmailConnected(s.connected === true)
      })
      .catch(() => {
        if (!cancelled) setEmailConnected(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  /* ── debounce name search → server param ── */
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [searchInput])

  /* ── load chase clients ── */
  const loadClients = useCallback(async () => {
    setClientsLoading(true)
    setClientsError(null)
    try {
      const data = await chaseService.listChaseClients({
        search: search || undefined,
        quarter: quarterFilter,
        chaseMode: chaseModeFilter,
        sortBy,
        sortDir,
        page,
        limit: pageLimit,
      })
      setChaseClients(data.clients)
      setTotalPages(data.totalPages)
      setTotalClients(data.totalClients)
      if (data.page !== page) setPage(data.page)
    } catch {
      setClientsError('Failed to load chase clients')
    } finally {
      setClientsLoading(false)
    }
  }, [search, quarterFilter, chaseModeFilter, sortBy, sortDir, page])

  /* ── load templates ── */
  const loadTemplates = useCallback(async () => {
    setTemplatesLoading(true)
    setTemplatesError(null)
    try {
      const data = await chaseTemplatesService.list()
      setTemplates(data)
      if (data.length > 0 && !selectedTemplateId) {
        setSelectedTemplateId(data[0].id)
      }
    } catch {
      setTemplatesError('Failed to load templates')
    } finally {
      setTemplatesLoading(false)
    }
  }, [selectedTemplateId])

  useEffect(() => {
    void loadClients()
  }, [loadClients])

  useEffect(() => {
    setSelected(new Set())
  }, [page, search, quarterFilter, chaseModeFilter, sortBy, sortDir])

  useEffect(() => {
    loadTemplates()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * When arriving from Clients → Chase selected (?targets=clientId|businessId,...),
   * pre-check those business rows once the chase list has loaded, then clean the URL.
   * Legacy ?ids=clientId still selects all business rows for those clients.
   */
  useEffect(() => {
    if (clientsLoading || preselectApplied.current) return

    const targetsRaw = searchParams.get('targets')
    const idsRaw = searchParams.get('ids')
    if (!targetsRaw && !idsRaw) return

    preselectApplied.current = true
    let matched: string[] = []
    let requestedCount = 0

    if (targetsRaw) {
      const requested = targetsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
      requestedCount = requested.length
      // Clients list deep-link: clientId|businessId → select all open periods for that business on this page
      matched = chaseClients
        .filter((c) =>
          requested.some((t) => {
            const [clientId, businessId] = t.split('|')
            return c.id === clientId && (c.businessId ?? '') === (businessId ?? '')
          }),
        )
        .map((c) => c.rowKey)
    } else if (idsRaw) {
      const requested = idsRaw
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
      requestedCount = requested.length
      const idSet = new Set(requested)
      matched = chaseClients.filter((c) => idSet.has(c.id)).map((c) => c.rowKey)
    }

    const missing = requestedCount - matched.length

    if (matched.length > 0) {
      setSelected(new Set(matched))
      setPreselectNote(
        missing > 0
          ? `${matched.length} of ${requestedCount} businesses selected. ${missing} could not be chased.`
          : `${matched.length} business${matched.length === 1 ? '' : 'es'} selected from the Clients list. Pick a template and send.`,
      )
    } else if (requestedCount > 0) {
      setPreselectNote(
        'None of the selected businesses are available to chase yet. Clients need to be HMRC-authorised first.',
      )
    }

    router.replace('/chase', { scroll: false })
  }, [clientsLoading, chaseClients, searchParams, router])

  /* ── client helpers ── */
  const overdueClients = chaseClients.filter((c) => c.daysOverdue > 0)
  const upcomingClients = chaseClients.filter((c) => c.daysOverdue <= 0 && c.daysSincePeriodEnd >= 1)
  const notStartedClients = chaseClients.filter((c) => c.daysOverdue <= 0 && c.daysSincePeriodEnd < 1)
  const filteredOverdue =
    typeFilter === 'all'
      ? overdueClients
      : overdueClients.filter((c) => c.workflowType === typeFilter)
  const filteredUpcoming =
    typeFilter === 'all'
      ? upcomingClients
      : upcomingClients.filter((c) => c.workflowType === typeFilter)
  const filteredNotStarted =
    typeFilter === 'all'
      ? notStartedClients
      : notStartedClients.filter((c) => c.workflowType === typeFilter)

  const toggleSelect = (rowKey: string) =>
    setSelected((p) => {
      const n = new Set(p)
      n.has(rowKey) ? n.delete(rowKey) : n.add(rowKey)
      return n
    })

  const openClientDetail = (id: string) => {
    router.push(`/clients/detail?id=${id}`)
  }

  const handleChaseModeChanged = (clientId: string, chaseMode: 'auto' | 'manual') => {
    setChaseClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, chaseMode } : c)),
    )
  }

  const templateForRow = (c: ChaseClientRecord): ChaseTemplateRecord | null => {
    const useAssigned = normalizeChaseMode(c.chaseMode) === 'auto' && chaseModeFilter !== 'manual'
    if (useAssigned) {
      return templates.find((t) => t.id === c.autoChaseTemplateId) ?? currentTemplate
    }
    return currentTemplate
  }

  const handleSend = async () => {
    const selectedRows = chaseClients.filter((c) => selected.has(c.rowKey))
    const needsManualTemplate = selectedRows.some(
      (c) => chaseModeFilter === 'manual' || normalizeChaseMode(c.chaseMode) !== 'auto',
    )
    if (needsManualTemplate && (!selectedTemplateId || !currentTemplate)) {
      setSendError('Please select a template before sending.')
      return
    }
    const missingAuto = selectedRows.find(
      (c) =>
        chaseModeFilter !== 'manual' &&
        normalizeChaseMode(c.chaseMode) === 'auto' &&
        !templateForRow(c),
    )
    if (missingAuto) {
      setSendError('No chase template is available for one of the selected auto businesses.')
      return
    }
    setSending(true)
    setSendError(null)
    try {
      await Promise.all(
        selectedRows.map((c) => {
          const template = templateForRow(c)
          if (!template) {
            throw new Error('No chase template is available for one of the selected businesses.')
          }
          const vars = {
            name: c.greetingName || chaseGreetingName(c.name, c.preferredName),
            business: c.business,
            business_name: c.businessName ?? c.business,
            quarter: c.quarter,
            deadline: c.deadline,
            agent_name: user?.name ?? 'Your accountant',
            firm_name: (user as { firmName?: string })?.firmName ?? 'Your firm',
          }
          return chaseService.sendChase({
            clientId: c.id,
            businessId: c.businessId ?? undefined,
            businessName: c.businessName ?? undefined,
            periodStartDate: c.periodStartDate ?? undefined,
            periodEndDate: c.periodEndDate ?? undefined,
            dueDate: c.dueDate ?? undefined,
            quarterLabel: c.quarter,
            templateId: template.id,
            channel: 'email',
            subject: renderTemplate(template.subject, vars),
            body: renderTemplate(template.body, vars),
          })
        })
      )
      setSelected(new Set())
      void loadClients()
    } catch {
      setSendError('Some chases failed to send. Please try again.')
    } finally {
      setSending(false)
    }
  }

  /* ── template helpers ── */
  const currentTemplate = templates.find((t) => t.id === selectedTemplateId) ?? null

  // First selected business row - used to render a live preview
  const previewClient = chaseClients.find((c) => selected.has(c.rowKey)) ?? null
  const previewTemplate = previewClient ? templateForRow(previewClient) : currentTemplate

  const previewVars = previewClient
    ? {
        name:
          previewClient.greetingName ||
          chaseGreetingName(previewClient.name, previewClient.preferredName),
        business: previewClient.business,
        business_name: previewClient.businessName ?? previewClient.business,
        quarter: previewClient.quarter,
        deadline: previewClient.deadline,
        agent_name: (user as { name?: string })?.name ?? 'Your accountant',
        firm_name: (user as { firmName?: string })?.firmName ?? 'Your firm',
      }
    : null

  const previewSubject = previewTemplate
    ? previewVars
      ? renderTemplate(previewTemplate.subject, previewVars)
      : previewTemplate.subject
    : ''

  const previewBody = previewTemplate
    ? previewVars
      ? renderTemplate(previewTemplate.body, previewVars)
      : previewTemplate.body
    : ''

  const openEdit = (t: ChaseTemplateRecord) => {
    setEditMode('edit')
    setEditName(t.name)
    setEditType(t.type)
    setEditSubject(t.subject)
    setEditBody(t.body)
    setSaveError(null)
  }

  const openNew = () => {
    setEditMode('new')
    setEditName('')
    setEditType('general')
    setEditSubject('')
    setEditBody('')
    setSaveError(null)
  }

  const cancelEdit = () => {
    setEditMode(null)
    setSaveError(null)
  }

  const handleSave = async () => {
    if (!editName.trim() || !editSubject.trim() || !editBody.trim()) {
      setSaveError('Name, subject and body are required')
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      if (editMode === 'new') {
        const payload: CreateChaseTemplatePayload = {
          name: editName.trim(),
          type: editType,
          subject: editSubject.trim(),
          body: editBody.trim(),
        }
        const created = await chaseTemplatesService.create(payload)
        setTemplates((prev) => [...prev, created])
        setSelectedTemplateId(created.id)
      } else if (editMode === 'edit' && selectedTemplateId) {
        const updated = await chaseTemplatesService.update(selectedTemplateId, {
          name: editName.trim(),
          type: editType,
          subject: editSubject.trim(),
          body: editBody.trim(),
        })
        setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
      }
      setEditMode(null)
    } catch {
      setSaveError('Failed to save template. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this template? This cannot be undone.')) return
    setDeletingId(id)
    setTemplatesError(null)
    try {
      await chaseTemplatesService.delete(id)
      const remaining = templates.filter((t) => t.id !== id)
      setTemplates(remaining)
      if (selectedTemplateId === id) {
        setSelectedTemplateId(remaining[0]?.id ?? null)
      }
      setEditMode(null)
    } catch (err) {
      setTemplatesError(
        err instanceof Error
          ? err.message
          : 'Could not delete this template. Unassign it from businesses first.',
      )
    } finally {
      setDeletingId(null)
    }
  }

  /* ── render ── */
  return (
    <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
      {/* Header bar */}
      <div
        style={{
          padding: '14px 28px',
          background: B.white,
          borderBottom: `1px solid ${B.borderStrong}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
          <div>
          <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.01em' }}>
            Chase manager
          </div>
          <div style={{ fontSize: 13, color: B.muted, marginTop: 4 }}>
            {clientsLoading
              ? 'Loading clients...'
              : clientsError
                ? clientsError
                : `${totalClients} authorised client${totalClients === 1 ? '' : 's'}${user?.role === 'staff' ? ' assigned to you' : ''} (page ${page}/${totalPages}): ${overdueClients.length} overdue, ${upcomingClients.length} in chase window, ${notStartedClients.length} upcoming · ${chaseClients.length} open period row${chaseClients.length === 1 ? '' : 's'}`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search client name..."
            style={{
              padding: '10px 13px',
              borderRadius: 8,
              border: `1px solid ${B.borderStrong}`,
              fontSize: 14,
              minWidth: 180,
              outline: 'none',
            }}
          />
          <select
            value={quarterFilter}
            onChange={(e) => {
              setQuarterFilter(e.target.value)
              setPage(1)
            }}
            style={{
              padding: '10px 13px',
              borderRadius: 8,
              border: `1px solid ${B.borderStrong}`,
              fontSize: 14,
              fontWeight: 500,
              color: B.text,
              background: B.white,
              cursor: 'pointer',
            }}
          >
            <option value="all">All quarters</option>
            <option value="Q1">Q1</option>
            <option value="Q2">Q2</option>
            <option value="Q3">Q3</option>
            <option value="Q4">Q4</option>
          </select>
          <select
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [by, dir] = e.target.value.split(':') as [
                'quarter' | 'deadline' | 'name',
                'asc' | 'desc',
              ]
              setSortBy(by)
              setSortDir(dir)
              setPage(1)
            }}
            style={{
              padding: '10px 13px',
              borderRadius: 8,
              border: `1px solid ${B.borderStrong}`,
              fontSize: 14,
              fontWeight: 500,
              color: B.text,
              background: B.white,
              cursor: 'pointer',
            }}
          >
            <option value="deadline:desc">Deadline (newest due)</option>
            <option value="deadline:asc">Deadline (oldest due)</option>
            <option value="quarter:asc">Quarter ascending</option>
            <option value="quarter:desc">Quarter descending</option>
            <option value="name:asc">Name A–Z</option>
            <option value="name:desc">Name Z–A</option>
          </select>
          <select
            value={chaseModeFilter}
            onChange={(e) => {
              const next = e.target.value
              setChaseModeFilter(next === 'auto' || next === 'manual' ? next : 'all')
              setPage(1)
            }}
            style={{
              padding: '10px 13px',
              borderRadius: 8,
              border: `1px solid ${B.borderStrong}`,
              fontSize: 14,
              fontWeight: 500,
              color: B.text,
              background: B.white,
              cursor: 'pointer',
            }}
          >
            <option value="all">All chase modes</option>
            <option value="auto">Auto</option>
            <option value="manual">Manual</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{
              padding: '10px 13px',
              borderRadius: 8,
              border: `1px solid ${B.borderStrong}`,
              fontSize: 14,
              fontWeight: 500,
              color: B.text,
              background: B.white,
              cursor: 'pointer',
            }}
          >
            <option value="all">All workflow types</option>
            <option value="bookkeeping">Bookkeeping reminder</option>
            <option value="data-request">Data request</option>
          </select>
          {selected.size > 0 && (
            <div
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}
            >
              <button
                onClick={handleSend}
                disabled={sending}
                style={{
                  padding: '10px 22px',
                  borderRadius: 8,
                  border: 'none',
                  background: sending ? B.muted : B.primary,
                  color: '#fff',
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: sending ? 'not-allowed' : 'pointer',
                }}
              >
                {sending
                  ? 'Sending...'
                  : `Send to ${selected.size} business${selected.size > 1 ? 'es' : ''}`}
            </button>
              {sendError && <span style={{ fontSize: 13, color: B.redText }}>{sendError}</span>}
            </div>
          )}
        </div>
        </div>

      {emailConnected === false && (
        <div
          style={{
            margin: '14px 28px 0',
            padding: '10px 14px',
            background: B.noticeBg,
            border: `1px solid ${B.noticeBorder}`,
            borderRadius: 8,
            fontSize: 13,
            color: B.noticeText,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span style={{ flex: 1, minWidth: 220 }}>
            {user?.role === 'staff'
              ? 'The firm owner must connect Gmail or Outlook before chase emails can be sent.'
              : 'Connect the firm Gmail or Outlook mailbox before sending chase emails.'}
          </span>
          <button
            type="button"
            onClick={() => router.push('/settings?section=email')}
            style={{
              padding: '6px 12px',
              borderRadius: 6,
              border: `1px solid ${B.noticeBorder}`,
              background: B.white,
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              color: B.noticeText,
            }}
          >
            {user?.role === 'staff' ? 'View email status' : 'Connect email'}
          </button>
                  </div>
      )}

      <div style={{ padding: '18px 28px', flex: 1 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 18, alignItems: 'start' }}>
          {/* ─────────── Left: client list ─────────── */}
                            <div>
            {/* Preselect banner from Clients → Chase selected */}
            {preselectNote && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '11px 15px',
                  background: B.blueBg,
                  border: '1px solid #7DD3FC',
                  borderRadius: 8,
                  fontSize: 14,
                  color: B.blueText,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <span>{preselectNote}</span>
                <button
                  type="button"
                  onClick={() => setPreselectNote(null)}
                  aria-label="Dismiss"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: B.blueText,
                    cursor: 'pointer',
                    fontSize: 16,
                    lineHeight: 1,
                    padding: 0,
                    flexShrink: 0,
                  }}
                >
                  ×
                </button>
                            </div>
            )}

            {/* Send error banner */}
            {sendError && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '11px 15px',
                  background: B.redBg,
                  border: '1px solid #FCA5A5',
                  borderRadius: 8,
                  fontSize: 14,
                  color: B.redText,
                }}
              >
                {sendError}
                          </div>
            )}

            {/* No template selected warning */}
            {selected.size > 0 &&
              !selectedTemplateId &&
              chaseClients.some(
                (c) =>
                  selected.has(c.rowKey) &&
                  (chaseModeFilter === 'manual' || normalizeChaseMode(c.chaseMode) !== 'auto'),
              ) && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '11px 15px',
                  background: B.noticeBg,
                  border: `1px solid ${B.noticeBorder}`,
                  borderRadius: 8,
                  fontSize: 14,
                  color: B.noticeText,
                }}
              >
                Select a template on the right before sending.
                          </div>
            )}

            {clientsLoading && (
              <div style={{ padding: '32px', textAlign: 'center', fontSize: 15, color: B.muted }}>
                Loading clients...
                        </div>
            )}

            {!clientsLoading && chaseClients.length === 0 && (
              <div
                style={{
                  ...CARD,
                  padding: '32px',
                  textAlign: 'center',
                  fontSize: 15,
                  color: B.muted,
                }}
              >
                {totalClients === 0
                  ? user?.role === 'staff'
                    ? 'No authorised clients assigned to you yet.'
                    : 'No authorised clients yet. Add and authorise clients to start chasing.'
                  : 'No open periods on this page for the current filters. Filed quarters are hidden.'}
                      </div>
            )}

            {filteredOverdue.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 9 }}>
                  <div style={{ width: 9, height: 9, borderRadius: 5, background: B.red }} />
                  <span style={{ fontSize: 15, fontWeight: 700, color: B.redText }}>
                    Overdue: deadline passed
                  </span>
                  <span style={{ fontSize: 14, color: B.muted }}>({filteredOverdue.length})</span>
                  </div>
                <ClientTable
                  clients={filteredOverdue}
                  selected={selected}
                  onToggle={toggleSelect}
                  onOpenClient={openClientDetail}
                  onChaseModeChanged={handleChaseModeChanged}
                />
                </div>
              )}
            {filteredUpcoming.length > 0 && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 9 }}>
                  <div style={{ width: 9, height: 9, borderRadius: 5, background: B.amber }} />
                  <span style={{ fontSize: 15, fontWeight: 700, color: B.amberText }}>
                    Chase window open: period ended, deadline pending
                  </span>
                  <span style={{ fontSize: 14, color: B.muted }}>({filteredUpcoming.length})</span>
                </div>
                <ClientTable
                  clients={filteredUpcoming}
                  selected={selected}
                  onToggle={toggleSelect}
                  onOpenClient={openClientDetail}
                  onChaseModeChanged={handleChaseModeChanged}
                />
              </div>
            )}
            {filteredNotStarted.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 9 }}>
                  <div style={{ width: 9, height: 9, borderRadius: 5, background: B.muted }} />
                  <span style={{ fontSize: 15, fontWeight: 700, color: B.muted }}>
                    Period still open: no chase needed yet
                  </span>
                  <span style={{ fontSize: 14, color: B.light }}>({filteredNotStarted.length})</span>
                </div>
                <ClientTable
                  clients={filteredNotStarted}
                  selected={selected}
                  onToggle={toggleSelect}
                  onOpenClient={openClientDetail}
                  onChaseModeChanged={handleChaseModeChanged}
                />
              </div>
            )}

            {!clientsLoading && totalClients > 0 && (
              <div
                style={{
                  marginTop: 16,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 13, color: B.muted }}>
                  Showing {pageLimit} clients per page (HMRC obligations loaded for this page only).
                  {quarterFilter !== 'all'
                    ? ' Quarter filter applies to periods on the current client page.'
                    : ''}
                </span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    type="button"
                    disabled={page <= 1 || clientsLoading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 8,
                      border: `1px solid ${B.borderStrong}`,
                      background: B.white,
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: page <= 1 ? 'not-allowed' : 'pointer',
                      color: page <= 1 ? B.muted : B.text,
                    }}
                  >
                    Previous
                  </button>
                  <span style={{ fontSize: 13, fontWeight: 600, color: B.text }}>
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages || clientsLoading}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 8,
                      border: `1px solid ${B.borderStrong}`,
                      background: B.white,
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: page >= totalPages ? 'not-allowed' : 'pointer',
                      color: page >= totalPages ? B.muted : B.text,
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ─────────── Right: templates ─────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Template list card */}
            <div style={CARD}>
              <div style={CARD_HEADER}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ fontSize: 16, fontWeight: 700 }}>Email chase templates</span>
                  <InfoTooltip label="What are chase templates?" align="left" width={320}>
                    These are reusable <strong>email chase</strong> messages for clients whose
                    records or data are outstanding, not portal chat. Pick a template here, tick
                    the clients on the left, then send.
                    {canManageTemplates
                      ? ' You can create, edit and delete templates, and use variables such as '
                      : ' Use variables such as '}
                    {'{name}'} or{' '}
                    {'{deadline}'} that are filled in per client.
                  </InfoTooltip>
                </div>
                {canManageTemplates && (
                <button
                  onClick={openNew}
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    padding: '7px 13px',
                    borderRadius: 7,
                    border: `1px solid ${B.borderStrong}`,
                    background: B.white,
                    cursor: 'pointer',
                    color: B.link,
                    whiteSpace: 'nowrap',
                  }}
                >
                  + New template
                </button>
                )}
              </div>

              <div style={{ padding: '10px 12px' }}>
                {templatesLoading && (
                  <div
                    style={{ padding: '14px', fontSize: 14, color: B.muted, textAlign: 'center' }}
                  >
                    Loading templates...
                  </div>
                )}
                {templatesError && (
                  <div
                    style={{
                      padding: '10px 12px',
                      marginBottom: 8,
                      fontSize: 13,
                      color: B.redText,
                      whiteSpace: 'pre-wrap',
                      background: B.redBg,
                      borderRadius: 8,
                    }}
                  >
                    {templatesError}
                  </div>
                )}
                {!templatesLoading &&
                  templates.map((t) => {
                    const active = selectedTemplateId === t.id && editMode !== 'new'
                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          setSelectedTemplateId(t.id)
                          setEditMode(null)
                        }}
                        style={{
                          padding: '11px 13px',
                          borderRadius: 8,
                          cursor: 'pointer',
                          marginBottom: 6,
                          background: active ? B.blueBg : B.white,
                          border: `1px solid ${active ? '#7DD3FC' : B.border}`,
                          boxShadow: active ? 'inset 3px 0 0 0 ' + B.primary : 'none',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: 600,
                              color: active ? B.blueText : B.text,
                            }}
                          >
                            {t.name}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <TypeBadge type={t.type} />
                            {canManageTemplates && isOwner && (
                            <Tooltip content="Delete this chase template" side="top" maxWidth={180}>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDelete(t.id)
                              }}
                              disabled={deletingId === t.id}
                              aria-label={`Delete ${t.name}`}
                              style={{
                                fontSize: 13,
                                padding: '3px 7px',
                                borderRadius: 6,
                                border: `1px solid ${B.border}`,
                                background: B.white,
                                color: B.light,
                                cursor: 'pointer',
                                lineHeight: 1,
                              }}
                            >
                              ✕
                            </button>
                            </Tooltip>
                            )}
                        </div>
                        </div>
                      </div>
                    )
                  })}
              </div>
            </div>

            {/* Preview / Edit card */}
            <div
              style={{
                background: B.white,
                borderRadius: 12,
                border: `1px solid ${B.border}`,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '14px 20px',
                  borderBottom: `1px solid ${B.border}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>
                    {editMode === 'new'
                      ? 'New template'
                      : editMode === 'edit'
                        ? 'Edit template'
                        : 'Preview'}
                  </div>
                  {!editMode && previewClient && (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 9px',
                        borderRadius: 10,
                        background: B.greenBg,
                        color: B.greenText,
                        border: '1px solid #A7F3D0',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {selected.size > 1
                        ? `${previewClient.name} +${selected.size - 1} more`
                        : previewClient.name}
                    </span>
                  )}
                  {!editMode && !previewClient && currentTemplate && (
                    <span style={{ fontSize: 11, color: B.light }}>
                      select a client to preview with real data
                    </span>
                  )}
                    </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {!editMode && currentTemplate && canManageTemplates && (
                    <button
                      onClick={() => openEdit(currentTemplate)}
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        padding: '5px 12px',
                        borderRadius: 7,
                        border: `1px solid ${B.border}`,
                        background: 'transparent',
                        cursor: 'pointer',
                        color: B.muted,
                      }}
                    >
                      Edit
                    </button>
                  )}
                  {editMode && (
                    <>
                      <button
                        onClick={cancelEdit}
                        style={{
                          fontSize: 12,
                          padding: '5px 12px',
                          borderRadius: 7,
                          border: `1px solid ${B.border}`,
                          background: 'transparent',
                          cursor: 'pointer',
                          color: B.muted,
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSave}
                        disabled={saving}
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          padding: '5px 12px',
                          borderRadius: 7,
                          border: 'none',
                          background: saving ? B.muted : B.green,
                          color: '#fff',
                          cursor: saving ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {saving ? 'Saving...' : 'Save'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div style={{ padding: '16px 20px' }}>
                {/* Preview mode */}
                {!editMode && (previewTemplate || currentTemplate) && (
                  <>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: B.muted,
                        marginBottom: 4,
                        textTransform: 'uppercase' as const,
                        letterSpacing: '0.04em',
                      }}
                    >
                      Subject
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        marginBottom: 14,
                        padding: '9px 13px',
                        background: previewClient ? B.white : B.surface,
                        borderRadius: 7,
                        border: `1px solid ${previewClient ? B.border : B.borderLight}`,
                        color: B.text,
                      }}
                    >
                      {previewSubject}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: B.muted,
                        marginBottom: 4,
                        textTransform: 'uppercase' as const,
                        letterSpacing: '0.04em',
                      }}
                    >
                      Body
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: previewClient ? B.text : B.muted,
                        lineHeight: 1.7,
                        padding: '12px',
                        background: previewClient ? B.white : B.surface,
                        borderRadius: 7,
                        border: `1px solid ${previewClient ? B.border : B.borderLight}`,
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {previewBody}
                    </div>
                  </>
                )}

                {/* Edit / New form */}
                {editMode && (
                  <>
                    {/* Name + type row */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 130px',
                        gap: 10,
                        marginBottom: 14,
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: B.muted,
                            marginBottom: 4,
                            textTransform: 'uppercase' as const,
                            letterSpacing: '0.04em',
                          }}
                        >
                          Name
                        </div>
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Template name"
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: 7,
                            border: `1px solid ${B.border}`,
                            fontSize: 13,
                            outline: 'none',
                            boxSizing: 'border-box',
                          }}
                        />
                  </div>
                      <div>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: B.muted,
                            marginBottom: 4,
                            textTransform: 'uppercase' as const,
                            letterSpacing: '0.04em',
                          }}
                        >
                          Type
                  </div>
                        <select
                          value={editType}
                          onChange={(e) => setEditType(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '9px 12px',
                            borderRadius: 7,
                            border: `1px solid ${B.border}`,
                            fontSize: 13,
                            color: B.text,
                            background: B.white,
                            outline: 'none',
                          }}
                        >
                          <option value="bookkeeping">Bookkeeping</option>
                          <option value="data-request">Data request</option>
                          <option value="general">General</option>
                        </select>
                </div>
              </div>

                    {/* Subject */}
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: B.muted,
                        marginBottom: 4,
                        textTransform: 'uppercase' as const,
                        letterSpacing: '0.04em',
                      }}
                    >
                      Subject
                    </div>
                    <input
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      placeholder="Email subject"
                      style={{
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: 7,
                        border: `1px solid ${B.border}`,
                        fontSize: 13,
                        marginBottom: 14,
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />

                    {/* Body */}
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: B.muted,
                        marginBottom: 4,
                        textTransform: 'uppercase' as const,
                        letterSpacing: '0.04em',
                      }}
                    >
                      Body
                    </div>
                    <textarea
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      placeholder="Email body..."
                      rows={10}
                      style={{
                        width: '100%',
                        padding: '12px',
                        borderRadius: 7,
                        border: `1px solid ${B.border}`,
                        fontSize: 13,
                        lineHeight: 1.7,
                        outline: 'none',
                        resize: 'vertical',
                        fontFamily: 'inherit',
                        boxSizing: 'border-box',
                      }}
                    />

                    {saveError && (
                      <div style={{ fontSize: 12, color: B.redText, marginTop: 8 }}>
                        {saveError}
                </div>
                    )}
                  </>
                )}

                <div style={{ fontSize: 11, color: B.light, marginTop: 12 }}>
                  Variables: {'{name}'} (preferred name or first name), {'{business}'} (NINO),{' '}
                  {'{business_name}'},{' '}
                  {'{quarter}'}, {'{deadline}'}, {'{agent_name}'}, {'{firm_name}'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─────────────────────────────────────── helpers ─────────────────────────────────────── */

function TypeBadge({ type }: { type: string }) {
  const bg = type === 'bookkeeping' ? B.purpleBg : type === 'data-request' ? B.blueBg : B.surface
  const color =
    type === 'bookkeeping' ? B.purpleText : type === 'data-request' ? B.blueText : B.muted
  const label = type === 'bookkeeping' ? 'BK' : type === 'data-request' ? 'DR' : 'GEN'
  return (
    <span
      style={{
        fontSize: 12,
        padding: '3px 8px',
        borderRadius: 6,
        background: bg,
        color,
        fontWeight: 700,
        border: `1px solid ${
          type === 'bookkeeping' ? '#C4B5FD' : type === 'data-request' ? '#7DD3FC' : B.borderStrong
        }`,
      }}
    >
      {label}
    </span>
  )
}

type ChaseClientRow = {
  rowKey: string
  id: string
  name: string
  business: string
  businessName: string | null
  quarter?: string
  deadline: string
  daysOverdue: number
  lastChase: string | null
  chaseCount: number
  status: string
  workflowType: string
  chaseMode?: 'auto' | 'manual'
  assignedChaseTemplateName?: string | null
  autoChaseTemplateName?: string | null
}

function ClientTable({
  clients,
  selected,
  onToggle,
  onOpenClient,
  onChaseModeChanged,
}: {
  clients: ChaseClientRow[]
  selected: Set<string>
  onToggle: (rowKey: string) => void
  onOpenClient: (id: string) => void
  onChaseModeChanged: (clientId: string, chaseMode: 'auto' | 'manual') => void
}) {
  return (
    <div style={CARD}>
      {clients.map((c, i) => (
        <div
          key={c.rowKey}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '13px 16px',
            borderBottom: i < clients.length - 1 ? `1px solid ${B.borderStrong}` : 'none',
            background: selected.has(c.rowKey) ? '#E0F2FE' : 'transparent',
          }}
        >
          <input
            type="checkbox"
            checked={selected.has(c.rowKey)}
            onChange={() => onToggle(c.rowKey)}
            aria-label={`Select ${c.name} ${c.businessName ?? ''} for chase`}
            style={{ cursor: 'pointer', accentColor: B.primary, width: 17, height: 17 }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <button
                  type="button"
                  onClick={() => onOpenClient(c.id)}
                  style={{
                    padding: 0,
                    border: 'none',
                    background: 'none',
                    fontWeight: 700,
                    fontSize: 15,
                    color: B.link,
                    textDecoration: 'underline',
                    textUnderlineOffset: 2,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {c.name}
                </button>
                <span style={{ color: B.text, fontSize: 14, marginLeft: 8, fontWeight: 600 }}>
                  {c.businessName ?? '-'}
                </span>
                {c.quarter && (
                  <span
                    style={{
                      marginLeft: 8,
                      fontSize: 12,
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: B.blueBg,
                      color: B.blueText,
                      border: '1px solid #BAE6FD',
                    }}
                  >
                    {c.quarter}
                  </span>
                )}
              </div>
              <ResponseBadge status={c.status} />
            </div>
            <div
              style={{
                display: 'flex',
                gap: 14,
                marginTop: 7,
                fontSize: 13,
                color: B.muted,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              {c.daysOverdue > 0 ? (
                <span>
                  Due: <b style={{ color: B.redText }}>{c.deadline}</b> ({c.daysOverdue}d overdue)
                </span>
              ) : (
                <span>
                  Due: <b style={{ color: B.text }}>{c.deadline}</b> ({Math.abs(c.daysOverdue)}d
                  left)
                </span>
              )}
              <span>
                Chased: <b style={{ color: B.text }}>{c.chaseCount}x</b>
              </span>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  padding: '3px 9px',
                  borderRadius: 6,
                  background: c.workflowType === 'bookkeeping' ? B.purpleBg : B.blueBg,
                  color: c.workflowType === 'bookkeeping' ? B.purpleText : B.blueText,
                  border: `1px solid ${c.workflowType === 'bookkeeping' ? '#C4B5FD' : '#7DD3FC'}`,
                }}
              >
                {c.assignedChaseTemplateName || c.autoChaseTemplateName || 'Default bookkeeping'}
              </span>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  padding: '3px 9px',
                  borderRadius: 6,
                  background: B.surface,
                  color: B.muted,
                  border: `1px solid ${B.borderStrong}`,
                }}
              >
                Email
              </span>
              <ChaseModeSelect
                clientId={c.id}
                chaseMode={normalizeChaseMode(c.chaseMode)}
                onChanged={(mode) => onChaseModeChanged(c.id, mode)}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
