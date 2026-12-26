import B from '@/styles/theme'
import type { SubmittedFiguresResponse } from '@/services/clients.service'
import { submittedFigureTotals } from '@/lib/submittedFiguresTotals'

interface Props {
  authorised: boolean
  outstandingBalance: number | null
  outstandingLoading?: boolean
  outstandingError?: boolean
  submittedFigures: SubmittedFiguresResponse | null
  submittedFiguresLoading: boolean
  showOutstanding?: boolean
  onOpenLiabilities?: () => void
  onOpenSubmittedFigures?: () => void
}

function fmtGbp(n: number): string {
  return `£${n.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

function SkeletonBar() {
  return (
    <div
      style={{
        height: 28,
        width: '70%',
        borderRadius: 6,
        marginTop: 5,
        background: `linear-gradient(90deg, ${B.surface} 25%, ${B.borderLight} 50%, ${B.surface} 75%)`,
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.4s infinite',
      }}
    />
  )
}

type FiguresState = 'idle' | 'loading' | 'no-data' | 'loaded'

function figuresStateOf(
  authorised: boolean,
  loading: boolean,
  figures: SubmittedFiguresResponse | null,
): FiguresState {
  if (!authorised) return 'idle'
  if (loading) return 'loading'
  if (figures === null) return 'idle'
  if (figures.periods.length === 0) {
    return 'no-data'
  }
  return 'loaded'
}

export default function MetricsStrip({
  authorised,
  outstandingBalance,
  outstandingLoading = false,
  outstandingError = false,
  submittedFigures,
  submittedFiguresLoading,
  showOutstanding = true,
  onOpenLiabilities,
  onOpenSubmittedFigures,
}: Props) {
  const figuresState = figuresStateOf(authorised, submittedFiguresLoading, submittedFigures)
  const outstandingColor = outstandingBalance != null && outstandingBalance > 0 ? B.red : B.green
  const totals = submittedFigures ? submittedFigureTotals(submittedFigures) : null
  const netValue =
    totals == null ? null : totals.netLoss > 0 ? -totals.netLoss : totals.netProfit

  const metrics = [
    {
      key: 'income',
      label: `Submitted income (YTD${submittedFigures ? ` ${submittedFigures.taxYear}` : ''})`,
      value:
        figuresState === 'loaded'
          ? fmtGbp(totals!.totalIncome)
          : figuresState === 'no-data'
            ? 'No data'
            : 'N/A',
      sub:
        figuresState === 'loaded'
          ? `${submittedFigures!.periods.length} submitted figure${submittedFigures!.periods.length === 1 ? '' : 's'}`
          : figuresState === 'no-data'
            ? 'No quarterly submissions yet'
            : authorised
              ? 'Authorised - HMRC data unavailable'
              : 'Authorise client to load',
      color: B.green,
      accentColor: figuresState === 'loaded' ? B.text : B.light,
      loading: figuresState === 'loading',
      onClick: onOpenSubmittedFigures,
    },
    {
      key: 'expenses',
      label: 'Submitted expenses (YTD)',
      value:
        figuresState === 'loaded'
          ? fmtGbp(totals!.totalExpenses)
          : figuresState === 'no-data'
            ? 'No data'
            : 'N/A',
      sub:
        figuresState === 'loaded'
          ? 'All business types'
          : figuresState === 'no-data'
            ? 'No quarterly submissions yet'
            : authorised
              ? 'Authorised - HMRC data unavailable'
              : 'Authorise client to load',
      color: B.amber,
      accentColor: figuresState === 'loaded' ? B.text : B.light,
      loading: figuresState === 'loading',
      onClick: onOpenSubmittedFigures,
    },
    {
      key: 'net',
      label: 'Net profit / loss (YTD)',
      value:
        figuresState === 'loaded' && netValue != null
          ? netValue < 0
            ? `-${fmtGbp(Math.abs(netValue))}`
            : fmtGbp(netValue)
          : figuresState === 'no-data'
            ? 'No data'
            : 'N/A',
      sub:
        figuresState === 'loaded'
          ? totals!.netLoss > 0
            ? 'Net loss'
            : 'Net profit'
          : figuresState === 'no-data'
            ? 'No quarterly submissions yet'
            : authorised
              ? 'Authorised - HMRC data unavailable'
              : 'Authorise client to load',
      color: figuresState === 'loaded' && totals!.netLoss > 0 ? B.red : B.primary,
      accentColor: figuresState === 'loaded' ? B.text : B.light,
      loading: figuresState === 'loading',
      onClick: onOpenSubmittedFigures,
    },
    ...(showOutstanding
      ? [
          {
            key: 'outstanding',
            label: 'Outstanding to HMRC',
            value: outstandingBalance != null ? fmtGbp(outstandingBalance) : 'N/A',
            sub: outstandingError
              ? 'Could not load - HMRC unavailable'
              : outstandingLoading
                ? 'Authorised - loading...'
                : outstandingBalance == null
                  ? authorised
                    ? 'No reliable balance from HMRC'
                    : 'Authorise client to load'
                  : outstandingBalance > 0
                    ? 'Payment due'
                    : 'All clear',
            color: outstandingError
              ? B.amber
              : outstandingBalance != null
                ? outstandingColor
                : B.light,
            accentColor: outstandingBalance != null ? B.text : B.light,
            loading: outstandingLoading,
            onClick: onOpenLiabilities,
          },
        ]
      : []),
  ]

  return (
    <>
      <style>{`
        @keyframes shimmer {
          0%   { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
      <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
        {metrics.map((m) => (
          <div
            key={m.key}
            role={m.onClick ? 'button' : undefined}
            tabIndex={m.onClick ? 0 : undefined}
            onClick={m.onClick}
            onKeyDown={
              m.onClick
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      m.onClick?.()
                    }
                  }
                : undefined
            }
            style={{
              flex: 1,
              background: B.white,
              borderRadius: 10,
              padding: '14px 16px',
              border: `1px solid ${B.border}`,
              boxShadow: B.cardShadow,
              position: 'relative',
              overflow: 'hidden',
              cursor: m.onClick ? 'pointer' : 'default',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 3,
                background: m.color,
                opacity: m.loading ? 0.4 : 1,
              }}
            />
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: B.muted,
                letterSpacing: '0.03em',
                textTransform: 'uppercase',
              }}
            >
              {m.label}
            </div>
            {m.loading ? (
              <SkeletonBar />
            ) : (
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  marginTop: 4,
                  color: m.accentColor,
                }}
              >
                {m.value}
              </div>
            )}
            <div style={{ fontSize: 12, color: B.light, marginTop: 3 }}>{m.sub}</div>
          </div>
        ))}
      </div>
    </>
  )
}
