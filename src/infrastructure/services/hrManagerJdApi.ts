import HttpClient from '@/infrastructure/http/HttpClient'
import type {
  HmJd,
  HmJdStatus,
  HrRecruitmentInfoPayload,
  HrTransitionStatus,
  JdSessionSummary,
} from '@/domain/models/HmJd'
import { normalizeJdResponse } from './hmJdApi'

export type RecruitmentInfo = HrRecruitmentInfoPayload

export interface JdHistory {
  id: string
  jd_id?: string
  actor_id?: string
  actor_name: string | null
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

function toHrRecruitmentPayload(body: RecruitmentInfo) {
  const trimOrNull = (v: string | null | undefined) => {
    if (v === null || v === undefined) return null
    const t = v.trim()
    return t ? t : null
  }
  return {
    benefits: trimOrNull(body.benefits),
    contact_email: trimOrNull(body.contact_email),
    contact_phone: trimOrNull(body.contact_phone),
    application_instructions: trimOrNull(body.application_instructions),
  }
}

export const hrManagerJdApi = {
  async list(
    params: {
      page: number
      page_size: number
      search: string
      status?: HmJdStatus
    },
    signal?: AbortSignal,
  ) {
    const data = (
      await client.get<
        Envelope<{
          items: HmJd[]
          total: number
          page: number
          page_size: number
        }>
      >(root, { params, signal })
    ).data.data
    return {
      ...data,
      items: (data.items || []).map(normalizeJdResponse),
    }
  },
  async sessionSummaries(jdIds: string[], signal?: AbortSignal) {
    if (!jdIds.length) return [] as JdSessionSummary[]
    const searchParams = new URLSearchParams()
    for (const id of jdIds.slice(0, 100)) {
      searchParams.append('jd_ids', id)
    }
    const data = (
      await client.get<Envelope<JdSessionSummary[]>>(
        `${root}/session-summaries?${searchParams.toString()}`,
        { signal },
      )
    ).data.data
    return data || []
  },
  async detail(id: string, signal?: AbortSignal) {
    const data = (
      await client.get<Envelope<HmJd>>(`${root}/${encodeURIComponent(id)}`, {
        signal,
      })
    ).data.data
    return normalizeJdResponse(data)
  },
  async update(id: string, body: RecruitmentInfo) {
    const data = (
      await client.patch<Envelope<HmJd>>(
        `${root}/${encodeURIComponent(id)}/recruitment-info`,
        toHrRecruitmentPayload(body),
      )
    ).data.data
    return normalizeJdResponse(data)
  },
  async updateStatus(id: string, status: HrTransitionStatus, reason?: string) {
    const data = (
      await client.patch<Envelope<HmJd>>(
        `${root}/${encodeURIComponent(id)}/status`,
        { status, ...(reason ? { reason } : {}) },
      )
    ).data.data
    return normalizeJdResponse(data)
  },
  async complete(id: string) {
    return hrManagerJdApi.updateStatus(id, 'COMPLETED')
  },
  async approve(id: string, reason?: string) {
    return hrManagerJdApi.updateStatus(id, 'APPROVED', reason)
  },
  async reject(id: string, reason: string) {
    return hrManagerJdApi.updateStatus(id, 'REJECTED', reason)
  },
  async requestChanges(id: string, reason: string) {
    return hrManagerJdApi.updateStatus(id, 'REQUESTED_CHANGES', reason)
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
