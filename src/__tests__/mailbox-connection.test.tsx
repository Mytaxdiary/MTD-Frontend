import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import EmailSection from '@/features/settings/components/EmailSection'

const mockGetStatus = jest.fn()
let mockIsOwner = true

jest.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ isOwner: mockIsOwner }),
}))

jest.mock('@/components/auth/CurrentUserProvider', () => ({
  useCurrentUser: () => ({ refresh: jest.fn() }),
}))

jest.mock('@/services/email-connection.service', () => ({
  emailConnectionService: {
    getStatus: (...args: unknown[]) => mockGetStatus(...args),
    rememberProvider: jest.fn(),
    rememberReturnPath: jest.fn(),
    getConnectUrl: jest.fn(),
    refreshToken: jest.fn(),
    disconnect: jest.fn(),
  },
}))

describe('firm mailbox connection', () => {
  beforeEach(() => {
    mockIsOwner = true
    mockGetStatus.mockResolvedValue({ connected: false })
  })

  it('lets the owner connect Gmail or Outlook and does not mention a system fallback', async () => {
    render(<EmailSection />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Connect Gmail' })).toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: 'Connect Outlook' })).toBeInTheDocument()
    expect(
      screen.getByText(
        /chase, invitation, and portal emails to clients send from that address/i,
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/fall back/i)).not.toBeInTheDocument()
  })

  it('shows staff the firm mailbox status without connect buttons', async () => {
    mockIsOwner = false
    render(<EmailSection />)

    await waitFor(() => {
      expect(
        screen.getByText(/Ask the firm owner to connect Gmail or Outlook/i),
      ).toBeInTheDocument()
    })

    expect(screen.queryByRole('button', { name: 'Connect Gmail' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Connect Outlook' })).not.toBeInTheDocument()
  })
})
