'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import B from '@/styles/theme'
import { currentUkTaxYear } from '@/lib/hmrc/taxYear'
import {
  clientsService,
  type ClientRecord,
  type SeCumulativeSummaryResponse,
  type UkPropertyCumulativeSummaryResponse,
} from '@/services/clients.service'

function fmtGbp(n: number): string {
  return `£${n.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

function fmtDate(iso?: string | null): string {
  if (!iso) return '-'
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const outlineBtn: React.CSSProperties = {
  padding: '8px 16px',
  borderRadius: 8,
  border: `1px solid ${B.border}`,
  background: B.white,
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
  color: B.text,
}

type ReviewKind = 'self-employment' | 'uk-property'

export default function QuarterlyReview() {
  const router = useRouter()
  const params = useSearchParams()
  const clientId = params.get('id')
  const businessId = params.get('businessId')
  const taxYear = params.get('taxYear') || currentUkTaxYear()
  const kind: ReviewKind = params.get('type') === 'uk-property' ? 'uk-property' : 'self-employment'
  const isProperty = kind === 'uk-property'

  const [client, setClient] = useState<ClientRecord | null>(null)
  const [seData, setSeData] = useState<SeCumulativeSummaryResponse | null>(null)
  const [propertyData, setPropertyData] = useState<UkPropertyCumulativeSummaryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const data = isProperty ? propertyData : seData
  const periodDates = data?.periodDates ?? null
  const income = isProperty
    ? (propertyData?.periodAmount ?? 0)
    : (seData?.periodIncome.turnover ?? 0) + (seData?.periodIncome.other ?? 0)
  const expenses = isProperty
    ? (propertyData?.consolidatedExpenses ?? 0)
    : (seData?.periodExpenses.consolidatedExpenses ?? 0)
  const net = income - expenses
  const breadcrumb = isProperty ? 'UK property cumulative figures' : 'Self-employment cumulative figures'

  const backToClient = () => {
    if (clientId) router.push(`/clients/detail?id=${encodeURIComponent(clientId)}`)
    else router.push('/clients')
  }

  useEffect(() => {
    if (!clientId || !businessId) {
      setLoading(false)
      setError(
        isProperty
          ? 'Open this screen from a UK property business on the client overview.'
          : 'Open this screen from a self-employment business on the client overview.',
      )
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)
    setSeData(null)
    setPropertyData(null)

    const summaryPromise = isProperty
      ? clientsService.getUkPropertyCumulative(clientId, businessId, taxYear)
      : clientsService.getSeCumulative(clientId, businessId, taxYear)

    Promise.all([clientsService.getOne(clientId), summaryPromise])
      .then(([c, summary]) => {
        if (cancelled) return
        setClient(c)
        if (isProperty) setPropertyData(summary as UkPropertyCumulativeSummaryResponse)
        else setSeData(summary as SeCumulativeSummaryResponse)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError((err as Error)?.message ?? 'Failed to load cumulative figures.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [clientId, businessId, taxYear, isProperty])

  return (
    <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          padding: '12px 28px',
          background: B.white,
          borderBottom: `1px solid ${B.border}`,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 13,
          flexShrink: 0,
        }}
      >
        <button type="button" onClick={() => router.push('/clients')} style={{ ...outlineBtn, padding: '4px 8px', border: 'none' }}>
          Clients
        </button>
        <span style={{ color: B.xlight }}>/</span>
        <button type="button" onClick={backToClient} style={{ ...outlineBtn, padding: '4px 8px', border: 'none' }}>
          {client?.name ?? 'Client'}
        </button>
        <span style={{ color: B.xlight }}>/</span>
        <span style={{ fontWeight: 600 }}>{breadcrumb}</span>
      </div>

      <div style={{ padding: '20px 28px 32px', maxWidth: 720 }}>
        <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>
          Cumulative figures
        </div>
        <div style={{ fontSize: 14, color: B.muted, marginTop: 4 }}>
          {client?.name ?? 'Client'}
          {data?.tradingName ? ` · ${data.tradingName}` : ''}
          {isProperty ? ' · UK property' : ''}
          {` · Tax year ${taxYear}`}
          {periodDates
            ? ` · ${fmtDate(periodDates.periodStartDate)} – ${fmtDate(periodDates.periodEndDate)}`
            : ''}
        </div>

        {loading && (
          <p style={{ fontSize: 13, color: B.muted, marginTop: 20 }}>Loading figures from HMRC...</p>
        )}

        {error && (
          <div
            style={{
              marginTop: 16,
              padding: '10px 12px',
              background: B.redBg,
              border: '1px solid #FECACA',
              borderRadius: 8,
              fontSize: 13,
              color: B.redText,
            }}
          >
            {error}
          </div>
        )}

        {!loading && data && (
          <>
            {data.source === 'sandbox-test' && (
              <div
                style={{
                  marginTop: 16,
                  padding: '10px 12px',
                  background: B.noticeBg,
                  border: `1px solid ${B.noticeBorder}`,
                  borderRadius: 8,
                  fontSize: 12,
                  color: B.noticeText,
                }}
              >
                No cumulative summary is on HMRC yet. These are sandbox test figures for the latest
                completed quarter.
              </div>
            )}

            {data.source === 'empty' && (
              <div
                style={{
                  marginTop: 16,
                  padding: '10px 12px',
                  background: B.noticeBg,
                  border: `1px solid ${B.noticeBorder}`,
                  borderRadius: 8,
                  fontSize: 12,
                  color: B.noticeText,
                }}
              >
                {isProperty
                  ? 'No cumulative figures found for this UK property business yet.'
                  : 'No cumulative figures found for this self-employment business yet.'}
              </div>
            )}

            {data.source === 'hmrc' && (
              <div style={{ marginTop: 12, fontSize: 12, color: B.muted }}>
                Figures retrieved from HMRC
                {data.submittedOn ? ` · last submitted ${fmtDate(data.submittedOn)}` : ''}.
              </div>
            )}

            <div
              style={{
                marginTop: 16,
                padding: '16px 18px',
                background: B.white,
                border: `1px solid ${B.borderLight}`,
                borderRadius: 10,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10 }}>
                Cumulative figures · {taxYear}
              </div>
              {isProperty ? (
                <Row label="Property income (rent)" value={fmtGbp(propertyData?.periodAmount ?? 0)} />
              ) : (
                <>
                  <Row label="Turnover" value={fmtGbp(seData?.periodIncome.turnover ?? 0)} />
                  <Row label="Other income" value={fmtGbp(seData?.periodIncome.other ?? 0)} />
                </>
              )}
              <Row label="Consolidated expenses" value={fmtGbp(expenses)} />
              <Row
                label="Net"
                value={net < 0 ? `-${fmtGbp(Math.abs(net))}` : fmtGbp(net)}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
              <button type="button" style={outlineBtn} onClick={backToClient}>
                Back to client
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 12,
        padding: '7px 0',
        fontSize: 13,
        borderBottom: `1px solid ${B.borderLight}`,
      }}
    >
      <span style={{ color: B.muted }}>{label}</span>
      <span style={{ fontWeight: 600 }}>{value}</span>
    </div>
  )
}
