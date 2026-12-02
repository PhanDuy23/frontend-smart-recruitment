import HttpClient from '@/infrastructure/http/HttpClient'
import type { HmJd, HmJdStatus } from '@/domain/models/HmJd'
import { normalizeJdResponse } from './hmJdApi'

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
  async complete(id: string) {
    const data = (
      await client.patch<Envelope<HmJd>>(
        `${root}/${encodeURIComponent(id)}/status`,
        { status: 'COMPLETED' },
      )
    ).data.data
    return normalizeJdResponse(data)
  },
  async approve(id: string, reason?: string) {
    const data = (
      await client.patch<Envelope<HmJd>>(
        `${root}/${encodeURIComponent(id)}/status`,
        { status: 'APPROVED', ...(reason ? { reason } : {}) },
      )
    ).data.data
    return normalizeJdResponse(data)
  },
  async reject(id: string, reason: string) {
    const data = (
      await client.patch<Envelope<HmJd>>(
        `${root}/${encodeURIComponent(id)}/status`,
        { status: 'REJECTED', reason },
      )
    ).data.data
    return normalizeJdResponse(data)
  },
  async requestChanges(id: string, reason: string) {
    const data = (
      await client.patch<Envelope<HmJd>>(
        `${root}/${encodeURIComponent(id)}/status`,
        { status: 'REQUESTED_CHANGES', reason },
      )
    ).data.data
    return normalizeJdResponse(data)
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
