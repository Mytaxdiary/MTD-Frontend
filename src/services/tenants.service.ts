import axiosClient from '@/lib/api/axiosClient'

export interface FirmDetails {
  id: string
  firmName: string
  contactName?: string
  contactEmail?: string
  phone?: string
  address?: string
  postcode?: string
  needsFirmDetails?: boolean
  hasLogo?: boolean
}

export interface UpdateFirmDetailsPayload {
  firmName?: string
  contactName?: string
  contactEmail?: string
  phone?: string
  address?: string
  postcode?: string
}

export interface ChaseSettings {
  autoChaseEnabled: boolean
  chaseFrequencyDays: number
}

export interface UpdateChaseSettingsPayload {
  autoChaseEnabled?: boolean
  chaseFrequencyDays?: number
}

const tenantsService = {
  async getFirmDetails(): Promise<FirmDetails> {
    const res = await axiosClient.get<{ data: FirmDetails }>('/tenants/me')
    return res.data.data
  },

  async updateFirmDetails(payload: UpdateFirmDetailsPayload): Promise<FirmDetails> {
    const res = await axiosClient.patch<{ data: FirmDetails }>('/tenants/me', payload)
    return res.data.data
  },

  async uploadLogo(file: File): Promise<FirmDetails> {
    const form = new FormData()
    form.append('file', file)
    const res = await axiosClient.post<{ data: FirmDetails }>('/tenants/me/logo', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data.data
  },

  async fetchLogoBlob(): Promise<Blob> {
    const res = await axiosClient.get<Blob>('/tenants/me/logo', { responseType: 'blob' })
    return res.data
  },

  async deleteLogo(): Promise<FirmDetails> {
    const res = await axiosClient.delete<{ data: FirmDetails }>('/tenants/me/logo')
    return res.data.data
  },

  async getChaseSettings(): Promise<ChaseSettings> {
    const res = await axiosClient.get<{ data: ChaseSettings }>('/tenants/me/chase-settings')
    return res.data.data
  },

  async updateChaseSettings(payload: UpdateChaseSettingsPayload): Promise<ChaseSettings> {
    const res = await axiosClient.patch<{ data: ChaseSettings }>(
      '/tenants/me/chase-settings',
      payload,
    )
    return res.data.data
  },
}

export default tenantsService
