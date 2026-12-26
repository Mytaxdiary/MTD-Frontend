'use client'
import { useCallback, useEffect, useState } from 'react'
import B from '@/styles/theme'
import {
  clientsService,
  type BusinessListItem,
  type ClientRecord,
  type SubmittedFiguresResponse,
} from '@/services/clients.service'
import { sanitizeHmrcAmount } from '@/lib/hmrc/liabilityLabel'
import LiabilitiesTab from '@/features/clients/LiabilitiesTab'
import ChasingTab from '@/features/clients/ChasingTab'
import NotesTab from '@/features/clients/NotesTab'
import { useCurrentUser } from '@/components/auth/CurrentUserProvider'
import { usePermissions } from '@/hooks/usePermissions'

import ClientDetailBreadcrumb from './detail/Breadcrumb'
import ClientDetailHeader from './detail/Header'
import MetricsStrip from './detail/MetricsStrip'
import OverviewTab from './detail/OverviewTab'
import ChatHistoryTab from './detail/ChatHistoryTab'

export default function ClientDetail({
  clientId = null,
  navigate = () => {},
}: {
  clientId?: string | null
  navigate?: (route: string) => void
}) {
  const { user } = useCurrentUser()
  const { canChase, canViewLiabilities, canViewNotes } = usePermissions()
  const [activeTab, setActiveTab] = useState('overview')
  const [client, setClient] = useState<ClientRecord | null>(null)
  const [clientLoading, setClientLoading] = useState(!!clientId)
  const [clientError, setClientError] = useState<string | null>(null)

  const [firstBusiness, setFirstBusiness] = useState<BusinessListItem | null>(null)
  const [outstandingBalance, setOutstandingBalance] = useState<number | null>(null)
  const [outstandingLoading, setOutstandingLoading] = useState(false)
  const [outstandingError, setOutstandingError] = useState(false)
  const [submittedFigures, setSubmittedFigures] = useState<SubmittedFiguresResponse | null>(null)
  const [submittedFiguresLoading, setSubmittedFiguresLoading] = useState(false)
  const [submittedFiguresError, setSubmittedFiguresError] = useState<string | null>(null)
  const [scrollToSubmittedFigures, setScrollToSubmittedFigures] = useState(false)

  const [previewLoading, setPreviewLoading] = useState(false)

  // ── Data fetching ───────────────────────────────────────────────────────────

  useEffect(() => {
    if (!clientId) {
      setClient(null)
      setClientLoading(false)
      return
    }
    setClientLoading(true)
    setClientError(null)
    setFirstBusiness(null)
    clientsService
      .getOne(clientId)
      .then((record) => {
        if (
          user?.role === 'staff' &&
          record.assignedToUserId &&
          record.assignedToUserId !== user.id
        ) {
          setClient(null)
          setClientError('Client not found')
          return
        }
        setClient(record)
      })
      .catch((err: unknown) => {
        setClientError((err as Error)?.message ?? 'Failed to load client.')
        setClient(null)
      })
      .finally(() => setClientLoading(false))
  }, [clientId, user?.id, user?.role])

  const fetchOutstanding = useCallback(async (id: string) => {
    setOutstandingLoading(true)
    setOutstandingError(false)
    try {
      const data = await clientsService.getBalanceAndTransactions(id, { onlyOpenItems: true })
      setOutstandingBalance(sanitizeHmrcAmount(data.balanceDetails?.totalBalance))
    } catch {
      setOutstandingBalance(null)
      setOutstandingError(true)
    } finally {
      setOutstandingLoading(false)
    }
  }, [])

  const fetchSubmittedFigures = useCallback(async (id: string) => {
    setSubmittedFiguresLoading(true)
    setSubmittedFiguresError(null)
    try {
      const data = await clientsService.getSubmittedFigures(id)
      setSubmittedFigures(data)
    } catch (err: unknown) {
      setSubmittedFigures(null)
      setSubmittedFiguresError(
        (err as Error)?.message ?? 'Failed to load submitted figures from HMRC.',
      )
    } finally {
      setSubmittedFiguresLoading(false)
    }
  }, [])

  useEffect(() => {
    if (client?.authorisedAt) {
      if (canViewLiabilities) void fetchOutstanding(client.id)
      else {
        setOutstandingBalance(null)
        setOutstandingLoading(false)
        setOutstandingError(false)
      }
      void fetchSubmittedFigures(client.id)
    } else {
      setOutstandingBalance(null)
      setOutstandingLoading(false)
      setOutstandingError(false)
      setSubmittedFigures(null)
      setSubmittedFiguresLoading(false)
      setSubmittedFiguresError(null)
    }
  }, [client?.id, client?.authorisedAt, fetchOutstanding, fetchSubmittedFigures, canViewLiabilities])

  useEffect(() => {
    if (!scrollToSubmittedFigures || activeTab !== 'overview') return
    let frame = 0
    let attempts = 0
    const tryScroll = () => {
      const el = document.getElementById('cumulative-submitted-figures')
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        setScrollToSubmittedFigures(false)
        return
      }
      if (attempts++ < 20) {
        frame = window.requestAnimationFrame(tryScroll)
        return
      }
      setScrollToSubmittedFigures(false)
    }
    frame = window.requestAnimationFrame(tryScroll)
    return () => window.cancelAnimationFrame(frame)
  }, [scrollToSubmittedFigures, activeTab, submittedFiguresLoading])

  useEffect(() => {
    if (activeTab === 'liabilities' && !canViewLiabilities) setActiveTab('overview')
    if (activeTab === 'notes' && !canViewNotes) setActiveTab('overview')
    if (activeTab === 'chasing' && !canChase) setActiveTab('overview')
    if (activeTab === 'chat' && !canChase) setActiveTab('overview')
  }, [activeTab, canViewLiabilities, canViewNotes, canChase])

  // ── Derived display values ──────────────────────────────────────────────────

  const displayName = client?.name ?? 'Priya Sharma'
  const displayNino = client?.nino ?? '-'
  const mtdBadge = client?.authorisedAt
    ? 'MTD Authorised'
    : client?.invitationStatus === 'accepted'
      ? 'Invite accepted'
      : 'MTD Pending'

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
      <ClientDetailBreadcrumb
        clientLoading={clientLoading}
        displayName={displayName}
        navigate={navigate}
      />

      <ClientDetailHeader
        client={client}
        clientLoading={clientLoading}
        firstBusiness={firstBusiness}
        mtdBadge={mtdBadge}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        clientId={clientId}
        previewLoading={previewLoading}
        setPreviewLoading={setPreviewLoading}
        onAssigned={(assignedToUserId) =>
          setClient((prev) => (prev ? { ...prev, assignedToUserId } : prev))
        }
        onChaseModeChanged={(chaseMode) =>
          setClient((prev) => (prev ? { ...prev, chaseMode } : prev))
        }
      />

      <div style={{ padding: '18px 28px', flex: 1 }}>
        <MetricsStrip
          authorised={!!client?.authorisedAt}
          outstandingBalance={outstandingBalance}
          outstandingLoading={outstandingLoading}
          outstandingError={outstandingError}
          submittedFigures={submittedFigures}
          submittedFiguresLoading={submittedFiguresLoading}
          showOutstanding={canViewLiabilities}
          onOpenLiabilities={
            canViewLiabilities
              ? () => {
                  setActiveTab('liabilities')
                }
              : undefined
          }
          onOpenSubmittedFigures={() => {
            setActiveTab('overview')
            setScrollToSubmittedFigures(true)
          }}
        />

        {clientError && !client && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '60px 24px',
              gap: 12,
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: 36 }}>⚠️</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: B.text }}>Client not found</div>
            <div style={{ fontSize: 13, color: B.muted, maxWidth: 320 }}>{clientError}</div>
            <button
              onClick={() => navigate('clients')}
              style={{
                marginTop: 8,
                padding: '8px 20px',
                borderRadius: 8,
                border: `1px solid ${B.border}`,
                background: B.white,
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
                color: B.text,
              }}
            >
              Back to clients
            </button>
          </div>
        )}

        {clientError && !client ? null : !clientId && (
          <div
            style={{
              marginBottom: 16,
              padding: '10px 12px',
              background: B.amberBg,
              border: '1px solid #FDE68A',
              borderRadius: 8,
              fontSize: 12,
              color: B.amberText,
            }}
          >
            Open a client from the Clients list to view their details. Demo layout below
            uses sample data.
          </div>
        )}

        {!clientError && activeTab === 'overview' && (
          <OverviewTab
            client={client}
            clientId={clientId}
            displayNino={displayNino}
            onFirstBusiness={setFirstBusiness}
            onClientUpdated={setClient}
            submittedFigures={submittedFigures}
            submittedFiguresLoading={submittedFiguresLoading}
            submittedFiguresError={submittedFiguresError}
          />
        )}

        {!clientError && activeTab === 'liabilities' && canViewLiabilities && client && (
          <LiabilitiesTab client={client} />
        )}

        {!clientError && activeTab === 'liabilities' && canViewLiabilities && !client && (
          <div
            style={{
              padding: '10px 12px',
              background: B.amberBg,
              border: '1px solid #FDE68A',
              borderRadius: 8,
              fontSize: 12,
              color: B.amberText,
            }}
          >
            Open a client from the Clients list to view HMRC liabilities.
          </div>
        )}

        {!clientError && activeTab === 'chasing' && canChase && <ChasingTab clientId={clientId} />}

        {!clientError && activeTab === 'chat' && canChase && (
          <ChatHistoryTab clientId={clientId} clientName={client?.name ?? 'client'} />
        )}

        {!clientError && activeTab === 'notes' && canViewNotes && <NotesTab clientId={clientId} />}
      </div>
    </div>
  )
}
