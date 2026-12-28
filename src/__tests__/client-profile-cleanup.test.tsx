import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import OverviewTab from '@/features/clients/detail/OverviewTab'
import type { ClientRecord } from '@/services/clients.service'

const mockListBusinesses = jest.fn()
const mockGetSubmittedFigures = jest.fn()
const mockGetPortalFiles = jest.fn()
const mockGetIncomeAndExpenditureObligations = jest.fn()
const mockGetCrystallisationObligations = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}))

jest.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    canAddClients: true,
    canChase: true,
    canViewLiabilities: true,
    canViewNotes: true,
  }),
}))

jest.mock('@/lib/hmrc/sandboxUi', () => ({
  isHmrcSandboxUiEnabled: () => false,
}))

jest.mock('@/lib/api/axiosClient', () => ({
  __esModule: true,
  default: { get: jest.fn() },
}))

jest.mock('@/services/chaseTemplates.service', () => ({
  chaseTemplatesService: {
    list: jest.fn().mockResolvedValue([]),
  },
}))

jest.mock('@/services/clients.service', () => ({
  clientsService: {
    listBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
    getSubmittedFigures: (...args: unknown[]) => mockGetSubmittedFigures(...args),
    getPortalFiles: (...args: unknown[]) => mockGetPortalFiles(...args),
    getIncomeAndExpenditureObligations: (...args: unknown[]) =>
      mockGetIncomeAndExpenditureObligations(...args),
    getCrystallisationObligations: (...args: unknown[]) =>
      mockGetCrystallisationObligations(...args),
    getBusinessDetails: jest.fn(),
    getUkPropertyFigures: jest.fn(),
    updateClient: jest.fn(),
    listBusinessChaseTemplates: jest.fn().mockResolvedValue([]),
    assignBusinessChaseTemplate: jest.fn(),
  },
}))

const client: ClientRecord = {
  id: 'client-1',
  tenantId: 'tenant-1',
  name: 'Janice Gill',
  nino: 'AA123456A',
  postcode: 'SW1A 1AA',
  email: 'janice@example.com',
  agentType: 'Main agent',
  invitationStatus: 'accepted',
  authorisedAt: '2026-04-06T00:00:00.000Z',
  createdAt: '2026-04-01T00:00:00.000Z',
}

describe('client profile cleanup', () => {
  beforeEach(() => {
    mockListBusinesses.mockResolvedValue({
      listOfBusinesses: [
        {
          businessId: 'XAIS123',
          typeOfBusiness: 'self-employment',
          tradingName: 'JG Self Employment',
        },
      ],
    })
    mockGetSubmittedFigures.mockResolvedValue({
      taxYear: '2026-27',
      totalIncome: 31625.28,
      totalExpenses: 22970.6,
      netProfit: 8654.68,
      netLoss: 0,
      periods: [],
    })
    mockGetPortalFiles.mockResolvedValue([])
    mockGetIncomeAndExpenditureObligations.mockResolvedValue({ obligations: [] })
    mockGetCrystallisationObligations.mockResolvedValue({ obligations: [] })
  })

  it('hides history, ITSA status, submit actions, and extra wording', async () => {
    render(
      <OverviewTab
        client={client}
        clientId={client.id}
        displayNino={client.nino}
        onFirstBusiness={() => undefined}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('JG Self Employment')).toBeInTheDocument()
    })

    expect(screen.queryByText('Client History')).not.toBeInTheDocument()
    expect(screen.queryByText('HMRC ITSA status')).not.toBeInTheDocument()
    expect(screen.queryByText(/Self Assessment Individual Details/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/v2\.0/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/BISS/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/period summaries/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Submit cumulative')).not.toBeInTheDocument()
    expect(screen.queryByText(/Amend and submit to HMRC/i)).not.toBeInTheDocument()
    expect(screen.getByText('HMRC businesses')).toBeInTheDocument()
    expect(screen.getByText('Income sources for this client')).toBeInTheDocument()
  })
})
