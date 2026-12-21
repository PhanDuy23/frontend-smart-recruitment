import {
  type CreateSessionPayload,
  type RecruitmentSession,
  type SessionDetail,
  type SessionFormOptions,
} from '@/domain/models/RecruitmentSession'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'

export interface ListSessionsParams {
  page?: number
  page_size?: number
  status?: string
  assigned_hr_id?: string
  search?: string
}

export interface ListSessionsResult {
  items: RecruitmentSession[]
  total: number
  page: number
  page_size: number
}

type Envelope<T> = { success: boolean; data: T }

export const RecruitmentSessionRepositoryImpl = () => {
  const client = HttpClient.getAxiosInstance()
  const root = Endpoints.RecruitmentSessions.ROOT

  return {
    async list(
      params: ListSessionsParams = {},
      signal?: AbortSignal,
    ): Promise<ListSessionsResult> {
      const res = await client.get<Envelope<ListSessionsResult>>(root, {
        params,
        signal,
      })
      return res.data.data
    },

    async detail(id: string, signal?: AbortSignal): Promise<SessionDetail> {
      const res = await client.get<Envelope<SessionDetail>>(
        `${root}/${encodeURIComponent(id)}`,
        { signal },
      )
      return res.data.data
    },

    async downloadJdPdf(id: string): Promise<Blob> {
      const res = await client.get<Blob>(
        `${root}/${encodeURIComponent(id)}/jd/pdf`,
        { responseType: 'blob', timeout: 60000 },
      )
      return res.data
    },

    async options(signal?: AbortSignal): Promise<SessionFormOptions> {
      const res = await client.get<Envelope<SessionFormOptions>>(
        `${root}/options`,
        { signal },
      )
      return res.data.data
    },

    async create(body: CreateSessionPayload): Promise<RecruitmentSession> {
      const res = await client.post<Envelope<RecruitmentSession>>(root, body)
      return res.data.data
    },

    async close(id: string): Promise<RecruitmentSession> {
      const res = await client.post<Envelope<RecruitmentSession>>(
        `${root}/${encodeURIComponent(id)}/close`,
      )
      return res.data.data
    },
  }
}

