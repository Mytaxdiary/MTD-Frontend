import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ClientDetail from '@/features/clients/clientDetail'
import type { ClientRecord, SubmittedFiguresResponse } from '@/services/clients.service'

const mockGetOne = jest.fn()
const mockGetSubmittedFigures = jest.fn()
const mockGetBalanceAndTransactions = jest.fn()
const mockListBusinesses = jest.fn()
const mockGetPortalFiles = jest.fn()
const mockGetIncomeAndExpenditureObligations = jest.fn()
const mockGetCrystallisationObligations = jest.fn()
let mockCanViewLiabilities = true

jest.mock('@/components/auth/CurrentUserProvider', () => ({
  useCurrentUser: () => ({ user: { id: 'owner-1', role: 'owner' }, loading: false }),
}))

jest.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    canChase: true,
    canViewLiabilities: mockCanViewLiabilities,
    canViewNotes: true,
    isOwner: true,
    isStaff: false,
    canAddClients: true,
  }),
}))

jest.mock('@/features/clients/useAssignableStaff', () => ({
  useAssignableStaff: () => ({ isOwner: true, isStaff: false, people: [] }),
}))

jest.mock('@/lib/hmrc/sandboxUi', () => ({
  isHmrcSandboxUiEnabled: () => false,
}))

jest.mock('@/lib/api/axiosClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}))

jest.mock('@/services/chaseTemplates.service', () => ({
  chaseTemplatesService: {
    list: jest.fn().mockResolvedValue([]),
  },
}))

jest.mock('@/features/clients/LiabilitiesTab', () => ({
  __esModule: true,
  default: () => <div>Liabilities panel</div>,
}))

jest.mock('@/services/clients.service', () => ({
  clientsService: {
    getOne: (...args: unknown[]) => mockGetOne(...args),
    getSubmittedFigures: (...args: unknown[]) => mockGetSubmittedFigures(...args),
    getBalanceAndTransactions: (...args: unknown[]) => mockGetBalanceAndTransactions(...args),
    listBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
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
  id: 'janice-1',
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

const figures: SubmittedFiguresResponse = {
  taxYear: '2026-27',
  totalIncome: 100,
  totalExpenses: 40,
  netProfit: 60,
  netLoss: 0,
  businesses: [],
  periods: [
    {
      label: 'YTD cumulative',
      businessId: 'biz-se',
      typeOfBusiness: 'self-employment',
      tradingName: 'JG Self Employment',
      income: 20000,
      expenses: 14000,
      net: 6000,
      cumulative: true,
    },
    {
      label: 'YTD cumulative',
      businessId: 'biz-prop',
      typeOfBusiness: 'uk-property',
      tradingName: 'JG Property',
      income: 11625.28,
      expenses: 8970.6,
      net: 2654.68,
      cumulative: true,
    },
  ],
}

describe('client profile figures', () => {
  beforeEach(() => {
    mockCanViewLiabilities = true
    mockGetOne.mockResolvedValue(client)
    mockGetSubmittedFigures.mockResolvedValue(figures)
    mockGetBalanceAndTransactions.mockResolvedValue({
      balanceDetails: { totalBalance: 120 },
    })
    mockListBusinesses.mockResolvedValue({ listOfBusinesses: [] })
    mockGetPortalFiles.mockResolvedValue([])
    mockGetIncomeAndExpenditureObligations.mockResolvedValue({ obligations: [] })
    mockGetCrystallisationObligations.mockResolvedValue({ obligations: [] })
    Element.prototype.scrollIntoView = jest.fn()
  })

  it('opens liabilities from outstanding, and scrolls to cumulative figures from income', async () => {
    const user = userEvent.setup()
    render(<ClientDetail clientId={client.id} />)

    await waitFor(() => {
      expect(screen.getAllByText('£31,625.28').length).toBeGreaterThan(1)
    })

    expect(mockGetSubmittedFigures).toHaveBeenCalledTimes(1)
    expect(screen.getAllByText('£22,970.6').length).toBeGreaterThan(1)
    expect(screen.getAllByText('£8,654.68').length).toBeGreaterThan(1)

    await user.click(screen.getByText('Outstanding to HMRC'))
    expect(await screen.findByText('Liabilities panel')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Overview' }))
    await user.click(screen.getByText(/Submitted income/i))

    await waitFor(() => {
      expect(screen.getByText('Cumulative submitted figures')).toBeInTheDocument()
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    })
  })

  it('hides outstanding to HMRC when staff cannot view liabilities', async () => {
    mockCanViewLiabilities = false
    render(<ClientDetail clientId={client.id} />)

    await waitFor(() => {
      expect(screen.getAllByText('£31,625.28').length).toBeGreaterThan(0)
    })

    expect(screen.queryByText('Outstanding to HMRC')).not.toBeInTheDocument()
  })
})
