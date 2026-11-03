import HttpClient from '@/infrastructure/http/HttpClient'
import type { HmJd } from '@/domain/models/HmJd'
import type { JdSessionSummary } from './recruitmentSessionsApi'
export type RecruitmentInfo = Pick<
  HmJd,
  | 'benefits'
  | 'employment_type'
  | 'work_mode'
  | 'work_location'
  | 'contact_email'
  | 'contact_phone'
  | 'application_instructions'
>
export interface JdHistory {
  id: string
  actor_name: string
  action: string
  reason: string | null
  changes: Record<
    string,
    { before: string | null; after: string | null }
  > | null
  created_at: string
}
const client = HttpClient.getAxiosInstance()
const root = 'api/v1/hr-manager/jds'
type Envelope<T> = { success: boolean; data: T }
export const hrManagerJdApi = {
  async sessionSummaries(jdIds: string[], signal?: AbortSignal) {
    const params = new URLSearchParams()
    jdIds.forEach((id) => params.append('jd_ids', id))
    return (
      await client.get<Envelope<JdSessionSummary[]>>(
        `${root}/session-summaries`,
        { params, signal },
      )
    ).data.data
  },
  async list(
    params: {
      page: number
      page_size: number
      search: string
      status?: 'PENDING_COMPLETION' | 'COMPLETED'
    },
    signal?: AbortSignal,
  ) {
    return (
      await client.get<
        Envelope<{
          items: HmJd[]
          total: number
          page: number
          page_size: number
        }>
      >(root, { params, signal })
    ).data.data
  },
  async detail(id: string, signal?: AbortSignal) {
    return (
      await client.get<Envelope<HmJd>>(`${root}/${encodeURIComponent(id)}`, {
        signal,
      })
    ).data.data
  },
  async update(id: string, body: RecruitmentInfo) {
    return (
      await client.patch<Envelope<HmJd>>(
        `${root}/${encodeURIComponent(id)}/recruitment-info`,
        body,
      )
    ).data.data
  },
  async complete(id: string) {
    return (
      await client.post<Envelope<HmJd>>(
        `${root}/${encodeURIComponent(id)}/complete`,
      )
    ).data.data
  },
  async history(id: string, page: number, signal?: AbortSignal) {
    return (
      await client.get<
        Envelope<{
          items: JdHistory[]
          total: number
          page: number
          page_size: number
        }>
      >(`${root}/${encodeURIComponent(id)}/history`, {
        params: { page, page_size: 20 },
        signal,
      })
    ).data.data
  },
}
