import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import ChaseSettingsSection from '@/features/settings/components/ChaseSettingsSection'
import ChaseManager from '@/features/chase/chaseManager'

const mockGetChaseSettings = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

jest.mock('@/components/auth/CurrentUserProvider', () => ({
  useCurrentUser: () => ({ user: { role: 'owner' }, loading: false }),
}))

jest.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ canManageTemplates: true }),
}))

jest.mock('@/services/tenants.service', () => ({
  __esModule: true,
  default: {
    getChaseSettings: (...args: unknown[]) => mockGetChaseSettings(...args),
    updateChaseSettings: jest.fn(),
  },
}))

jest.mock('@/services/email-connection.service', () => ({
  emailConnectionService: {
    getStatus: jest.fn().mockResolvedValue({ connected: true }),
  },
}))

jest.mock('@/services/chaseTemplates.service', () => ({
  chaseTemplatesService: {
    list: jest.fn().mockResolvedValue([]),
  },
}))

jest.mock('@/services/chase.service', () => ({
  chaseService: {
    listChaseClients: jest.fn().mockResolvedValue({
      clients: [
        {
          rowKey: 'client-1::biz-1::2026-10-06',
          id: 'client-1',
          businessId: 'biz-1',
          businessName: 'JG Self Employment',
          typeOfBusiness: 'self-employment',
          name: 'Janice Gill',
          greetingName: 'Janice',
          business: 'AA123456A',
          deadline: '7 Feb 2027',
          daysOverdue: 0,
          daysSincePeriodEnd: 0,
          quarter: 'Q3',
          lastChase: null,
          chaseCount: 0,
          status: 'not-started',
          channel: 'email',
          workflowType: 'bookkeeping',
          chaseMode: 'manual',
        },
      ],
      page: 1,
      limit: 5,
      totalClients: 1,
      totalPages: 1,
    }),
  },
  chaseGreetingName: (name: string) => name,
  renderTemplate: (value: string) => value,
}))

jest.mock('@/features/clients/ChaseModeSelect', () => ({
  __esModule: true,
  default: () => <span>Manual</span>,
  normalizeChaseMode: (mode?: string | null) => (mode === 'auto' ? 'auto' : 'manual'),
}))

describe('chase wording cleanup', () => {
  beforeEach(() => {
    mockGetChaseSettings.mockResolvedValue({
      autoChaseEnabled: false,
      chaseFrequencyDays: 7,
    })
  })

  it('says clients default to manual and extra chases can be sent manually', async () => {
    render(<ChaseSettingsSection />)

    await waitFor(() => {
      expect(
        screen.getByText('Clients default to manual. Additional chases can be sent manually from Chase manager.'),
      ).toBeInTheDocument()
    })

    expect(screen.queryByText(/by hand/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/start as manual/i)).not.toBeInTheDocument()
  })

  it('removes send by hand and firm auto chase helper text from Chase manager', async () => {
    render(<ChaseManager />)

    await waitFor(() => {
      expect(screen.getByText('Chase manager')).toBeInTheDocument()
    })

    expect(screen.queryByText('Send by hand')).not.toBeInTheDocument()
    expect(screen.queryByText(/Firm auto chase is off/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Firm auto chase is on/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/separate from portal chat/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/by hand/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Emails will send from My Tax Diary/i)).not.toBeInTheDocument()
  })
})
