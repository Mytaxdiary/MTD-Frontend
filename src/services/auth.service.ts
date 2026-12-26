import axiosClient from '@/lib/api/axiosClient'

// ── Payload types ──────────────────────────────────────────────────────────

export interface LoginPayload {
  email: string
  password: string
  captchaToken?: string
}

export interface RegisterPayload {
  firstName: string
  lastName: string
  practiceName: string
  email: string
  password: string
  captchaToken?: string
}

export interface ForgotPasswordPayload {
  email: string
  captchaToken?: string
}

export interface ResetPasswordPayload {
  token: string
  password: string
}

// ── Response types ─────────────────────────────────────────────────────────

export interface StaffPermissions {
  canAddClients: boolean
  canChase: boolean
  canViewLiabilities: boolean
  canViewNotes: boolean
  canManageTemplates: boolean
  canViewSettings: boolean
  canInviteStaff: boolean
}

export interface AuthUser {
  id: string
  name: string
  firstName?: string
  lastName?: string
  email: string
  firmName: string
  isEmailVerified: boolean
  mfaEnabled?: boolean
  role?: 'owner' | 'staff' | 'admin'
  permissions?: StaffPermissions
  tenantId?: string | null
  billingStatus?: string | null
  /** ISO timestamp when free trial ends */
  trialEndsAt?: string | null
  /** Owner: show complete-firm-details banner until profile fields are filled */
  needsFirmDetails?: boolean
  /** Owner: firm Gmail or Outlook is not connected yet */
  needsMailboxConnection?: boolean
  /** True when the firm mailbox is connected */
  firmMailboxConnected?: boolean
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  accessTokenExpiresAt: string
}

export interface SessionResponse {
  user: AuthUser
  accessTokenExpiresAt: string
  refreshed: boolean
}

export interface AuthResponse extends AuthTokens {
  user: AuthUser
  requiresMfa?: boolean
  mfaToken?: string
}

export interface MfaSetupResponse {
  secret: string
  otpauthUrl: string
  setupToken: string
}

// ── Service ────────────────────────────────────────────────────────────────

/**
 * Auth API service.
 * Tokens are managed as httpOnly cookies by the backend.
 * The browser sends/receives them automatically - no manual handling needed.
 */
export const authService = {
  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    const { data } = await axiosClient.post<{ success: true; data: AuthResponse }>(
      '/auth/login',
      payload
    )
    return data.data
  },

  /** Platform product-owner admin sign-in. */
  adminLogin: async (payload: LoginPayload): Promise<AuthResponse> => {
    const { data } = await axiosClient.post<{ success: true; data: AuthResponse }>(
      '/auth/admin/login',
      payload
    )
    return data.data
  },

  register: async (payload: RegisterPayload): Promise<AuthResponse> => {
    const { data } = await axiosClient.post<{ success: true; data: AuthResponse }>(
      '/auth/register',
      payload
    )
    return data.data
  },

  forgotPassword: async (payload: ForgotPasswordPayload): Promise<void> => {
    await axiosClient.post('/auth/forgot-password', payload)
  },

  resetPassword: async (payload: ResetPasswordPayload): Promise<void> => {
    await axiosClient.post('/auth/reset-password', payload)
  },

  /**
   * Silent refresh - no body needed.
   * The refresh token httpOnly cookie is sent automatically by the browser.
   */
  refreshToken: async (): Promise<AuthTokens> => {
    const { data } = await axiosClient.post<{ success: true; data: AuthTokens }>('/auth/refresh')
    return data.data
  },

  getSession: async (): Promise<SessionResponse> => {
    const { data } = await axiosClient.get<{ success: true; data: SessionResponse }>(
      '/auth/session'
    )
    return data.data
  },

  /**
   * Logout - no body needed.
   * The backend reads the refresh token from the httpOnly cookie and clears both cookies.
   */
  logout: async (): Promise<void> => {
    await axiosClient.post('/auth/logout')
  },

  /**
   * Verify email address with the token from the verification email link.
   */
  verifyEmail: async (token: string): Promise<void> => {
    await axiosClient.get(`/auth/verify-email?token=${encodeURIComponent(token)}`)
  },

  getProfile: async (): Promise<AuthUser> => {
    const { data } = await axiosClient.get<{ success: true; data: AuthUser }>('/auth/profile')
    return data.data
  },

  updateProfile: async (payload: {
    firstName: string
    lastName: string
  }): Promise<AuthUser> => {
    const { data } = await axiosClient.patch<{ success: true; data: AuthUser }>(
      '/auth/profile',
      payload,
    )
    return data.data
  },

  getAdminProfile: async (): Promise<AuthUser> => {
    const { data } = await axiosClient.get<{ success: true; data: AuthUser }>('/admin/me')
    return data.data
  },

  mfaSetup: async (): Promise<MfaSetupResponse> => {
    const { data } = await axiosClient.get<{ success: true; data: MfaSetupResponse }>(
      '/auth/mfa/setup'
    )
    return data.data
  },

  mfaEnable: async (setupToken: string, code: string): Promise<void> => {
    await axiosClient.post('/auth/mfa/enable', { setupToken, code })
  },

  mfaDisable: async (password: string, code: string): Promise<void> => {
    await axiosClient.post('/auth/mfa/disable', { password, code })
  },

  mfaVerify: async (mfaToken: string, code: string): Promise<AuthResponse> => {
    const { data } = await axiosClient.post<{ success: true; data: AuthResponse }>(
      '/auth/mfa/verify',
      { mfaToken, code }
    )
    return data.data
  },

  /** After Google login, Nest stores MFA challenge in httpOnly cookie; this pulls it once. */
  mfaPending: async (): Promise<{ requiresMfa: boolean; mfaToken?: string }> => {
    const { data } = await axiosClient.get<{
      success: true
      data: { requiresMfa: boolean; mfaToken?: string }
    }>('/auth/mfa/pending')
    return data.data
  },

  /** Full browser navigation to Nest Google OAuth start (same-site cookies on API host). */
  googleLoginUrl: (returnPath = '/dashboard'): string => {
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3500/api/v1').replace(
      /\/$/,
      '',
    )
    const q = new URLSearchParams({ returnPath })
    return `${base}/auth/google/start?${q.toString()}`
  },

  googleLinkUrl: (returnPath = '/settings?section=security'): string => {
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3500/api/v1').replace(
      /\/$/,
      '',
    )
    const q = new URLSearchParams({ returnPath })
    return `${base}/auth/google/link?${q.toString()}`
  },

  microsoftLoginUrl: (returnPath = '/dashboard'): string => {
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3500/api/v1').replace(
      /\/$/,
      '',
    )
    const q = new URLSearchParams({ returnPath })
    return `${base}/auth/microsoft/start?${q.toString()}`
  },

  microsoftLinkUrl: (returnPath = '/settings?section=security'): string => {
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3500/api/v1').replace(
      /\/$/,
      '',
    )
    const q = new URLSearchParams({ returnPath })
    return `${base}/auth/microsoft/link?${q.toString()}`
  },

  getSocialAccounts: async (): Promise<SocialAccountsResponse> => {
    const { data } = await axiosClient.get<{ success: true; data: SocialAccountsResponse }>(
      '/auth/social-accounts',
    )
    return data.data
  },

  unlinkGoogle: async (): Promise<{ message: string }> => {
    const { data } = await axiosClient.delete<{ success: true; data: { message: string } }>(
      '/auth/social-accounts/google',
    )
    return data.data
  },

  unlinkMicrosoft: async (): Promise<{ message: string }> => {
    const { data } = await axiosClient.delete<{ success: true; data: { message: string } }>(
      '/auth/social-accounts/microsoft',
    )
    return data.data
  },
}

export interface SocialAccountsResponse {
  googleConfigured: boolean
  microsoftConfigured: boolean
  providers: Array<{
    provider: 'google' | 'microsoft'
    email: string | null
    linkedAt: string
    lastLoginAt: string | null
  }>
  hasPassword: boolean
  canUnlinkGoogle: boolean
  canUnlinkMicrosoft: boolean
}
