import axios from 'axios'
import { type EmailCvRepository } from '@/application/repositories/EmailCvRepository'
import {
  type GmailConnection,
  type GmailSyncResult,
} from '@/domain/models/EmailCvIntake'
import { getStoredAccessToken } from '@/shared/auth-storage'
import { Endpoints } from '@/shared/endpoints'

type Envelope<T> = { success: boolean; data: T }

export const EmailCvRepositoryImpl = (): EmailCvRepository => {
  const client = axios.create({ baseURL: `/${Endpoints.EmailCv.ROOT}`, timeout: 30000 })
  client.interceptors.request.use((config) => {
    const token = getStoredAccessToken()
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
  })

  return {
    async connection(signal?: AbortSignal): Promise<GmailConnection> {
      const res = await client.get<Envelope<GmailConnection>>('/connection', {
        signal,
      })
      return res.data.data
    },

    async startOAuth(): Promise<{ authorization_url: string; expires_in: number }> {
      const res = await client.post<
        Envelope<{ authorization_url: string; expires_in: number }>
      >('/oauth/start', undefined, { withCredentials: true })
      return res.data.data
    },

    async sync(maxMessages: number, pageToken?: string): Promise<GmailSyncResult> {
      const res = await client.post<Envelope<GmailSyncResult>>(
        '/sync',
        undefined,
        {
          params: {
            max_messages: maxMessages,
            ...(pageToken ? { page_token: pageToken } : {}),
          },
          timeout: 300000,
        },
      )
      return res.data.data
    },
  }
}

