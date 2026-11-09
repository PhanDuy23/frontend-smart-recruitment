import HttpClient from '@/infrastructure/http/HttpClient'
import type { HmJd, HmJdInput, HmJdStatus } from '@/domain/models/HmJd'
const client = HttpClient.getAxiosInstance()
const endpoint = 'api/v1/hiring-manager/jds'
type Envelope<T> = { success: boolean; data: T }
export const hmJdApi = {
  async list(
    params: {
      page: number
      page_size: number
      search: string
      status?: HmJdStatus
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
      >(endpoint, { params, signal })
    ).data.data
  },
  async detail(id: string, signal?: AbortSignal) {
    return (
      await client.get<Envelope<HmJd>>(
        `${endpoint}/${encodeURIComponent(id)}`,
        { signal },
      )
    ).data.data
  },
  async create(body: HmJdInput) {
    return (await client.post<Envelope<HmJd>>(endpoint, body)).data.data
  },
  async update(id: string, body: HmJdInput) {
    return (
      await client.patch<Envelope<HmJd>>(
        `${endpoint}/${encodeURIComponent(id)}`,
        body,
      )
    ).data.data
  },
  async deleteDraft(id: string) {
    await client.delete(`${endpoint}/${encodeURIComponent(id)}`)
  },
  async submit(id: string) {
    return (
      await client.post<Envelope<HmJd>>(
        `${endpoint}/${encodeURIComponent(id)}/submit`,
      )
    ).data.data
  },
}
export function hmJdError(error: unknown): string {
  const formatted = error as { error?: { message?: string } }
  return formatted?.error?.message || 'Không thể xử lý JD. Vui lòng thử lại.'
}
