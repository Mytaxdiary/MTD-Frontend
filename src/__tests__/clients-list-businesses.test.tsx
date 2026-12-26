import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ClientList from '@/features/clients/clientList'
import type { ClientRecord } from '@/services/clients.service'

const mockList = jest.fn()
const mockPush = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

jest.mock('@/components/auth/CurrentUserProvider', () => ({
  useCurrentUser: () => ({ user: { id: 'owner-1', role: 'owner' }, loading: false }),
}))

jest.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    isStaff: false,
    isOwner: true,
    canAddClients: true,
    canChase: true,
  }),
}))

jest.mock('@/features/clients/useAssignableStaff', () => ({
  useAssignableStaff: () => ({ people: [] }),
}))

jest.mock('@/features/clients/AssigneeSelect', () => ({
  __esModule: true,
  default: () => <span>Assign</span>,
}))

jest.mock('@/services/clients.service', () => ({
  clientsService: {
    list: (...args: unknown[]) => mockList(...args),
    resendInvitation: jest.fn(),
  },
}))

const janice: ClientRecord = {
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
  businesses: [
    {
      businessId: 'biz-se',
      typeOfBusiness: 'self-employment',
      tradingName: 'JG Self Employment',
      chaseCount: 0,
      lastChaseAt: null,
      lastChaseStatus: null,
    },
    {
      businessId: 'biz-prop',
      typeOfBusiness: 'uk-property',
      tradingName: 'JG Property',
      chaseCount: 1,
      lastChaseAt: '2026-07-01T00:00:00.000Z',
      lastChaseStatus: 'sent',
    },
  ],
}

const pending: ClientRecord = {
  id: 'pending-1',
  tenantId: 'tenant-1',
  name: 'Pending Client',
  nino: 'BB123456B',
  postcode: 'SW1A 1AA',
  email: 'pending@example.com',
  agentType: 'Main agent',
  invitationStatus: 'pending',
  invitationId: 'invite-1',
  createdAt: '2026-04-01T00:00:00.000Z',
  businesses: [],
}

describe('clients list businesses', () => {
  beforeEach(() => {
    mockPush.mockReset()
    mockList.mockResolvedValue({
      clients: [janice, pending],
      total: 2,
      page: 1,
      totalPages: 1,
    })
    window.alert = jest.fn()
  })

  it('shows each client once and stacks that client businesses', async () => {
    render(<ClientList />)

    await waitFor(() => {
      expect(screen.getByText('Janice Gill')).toBeInTheDocument()
    })

    expect(screen.getAllByText('Janice Gill')).toHaveLength(1)
    expect(screen.getByText('JG Self Employment')).toBeInTheDocument()
    expect(screen.getByText('JG Property')).toBeInTheDocument()
    expect(screen.getByText('2 clients · Page 1 of 1')).toBeInTheDocument()
  })

  it('sends every business of a selected client to Chase manager', async () => {
    const user = userEvent.setup()
    render(<ClientList />)

    await waitFor(() => {
      expect(screen.getByText('Janice Gill')).toBeInTheDocument()
    })

    const checkboxes = screen.getAllByRole('checkbox')
    await user.click(checkboxes[1])
    await user.click(screen.getByRole('button', { name: 'Chase selected' }))

    expect(mockPush).toHaveBeenCalledWith('/chase?targets=janice-1%7Cbiz-se%2Cjanice-1%7Cbiz-prop')
  })

  it('does not chase a pending invite client', async () => {
    const user = userEvent.setup()
    render(<ClientList />)

    await waitFor(() => {
      expect(screen.getByText('Pending Client')).toBeInTheDocument()
    })

    const checkboxes = screen.getAllByRole('checkbox')
    await user.click(checkboxes[2])
    await user.click(screen.getByRole('button', { name: 'Chase selected' }))

    expect(window.alert).toHaveBeenCalled()
    expect(mockPush).not.toHaveBeenCalled()
  })
})
