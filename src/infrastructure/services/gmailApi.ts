import axios from 'axios'
import { getStoredAccessToken } from '@/shared/auth-storage'

export interface GmailConnection {
  auto_sync?: {
    enabled: boolean
    interval_seconds: number
    phase: 'disabled' | 'waiting' | 'initial_sync' | 'incremental'
    last_checked_at: string | null
    last_success_at: string | null
    next_poll_at: string | null
    last_error: string | null
  }
  configured: boolean
  connected: boolean
  mailbox: string
  requires_reconnect: boolean
  connected_at?: string
  access_token_expires_at?: string
}
export interface GmailImportItem {
  message_id: string
  filename?: string
  status: 'imported' | 'skipped' | 'failed'
  reason?: string
  cv_id?: string
  cv_file_id?: string
}
export interface GmailSyncResult {
  messages_scanned: number
  imported: number
  skipped: number
  failed: number
  items: GmailImportItem[]
  next_page_token?: string | null
}
type Envelope<T> = { success: boolean; data: T }
// Same-origin requests preserve the browser-bound OAuth cookie. Vite proxies
// this prefix locally; production hosting must forward it to the backend.
const client = axios.create({ baseURL: '/api/v1/email-cv', timeout: 30000 })
client.interceptors.request.use((config) => {
  const token = getStoredAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
export const gmailApi = {
  async connection(signal?: AbortSignal) {
    return (
      await client.get<Envelope<GmailConnection>>('/connection', { signal })
    ).data.data
  },
  async start() {
    return (
      await client.post<
        Envelope<{ authorization_url: string; expires_in: number }>
      >('/oauth/start', undefined, { withCredentials: true })
    ).data.data
  },
  async sync(maxMessages: number, pageToken?: string) {
    return (
      await client.post<Envelope<GmailSyncResult>>('/sync', undefined, {
        params: {
          max_messages: maxMessages,
          ...(pageToken ? { page_token: pageToken } : {}),
        },
        // Imports are sequential and may involve many Gmail/S3 requests. Never
        // automatically retry a sync whose response was lost.
        timeout: 300000,
      })
    ).data.data
  },
}
export function gmailError(error: unknown): string {
  if (!axios.isAxiosError(error))
    return 'Không thể thực hiện thao tác. Vui lòng thử lại.'
  if (error.code === 'ECONNABORTED')
    return 'Hết thời gian chờ. Backend có thể vẫn đang nhập CV. Kiểm tra CV tiếp nhận trước khi đồng bộ lại; file đã nhập sẽ được bỏ qua.'
  if (!error.response)
    return 'Không kết nối được backend. Kiểm tra backend và cấu hình proxy Gmail.'
  if (error.response.status === 401)
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
  if (error.response.status === 403)
    return 'Tài khoản không có quyền thực hiện thao tác này.'
  const data = error.response.data
  return typeof data?.detail === 'string'
    ? data.detail
    : typeof data?.message === 'string'
      ? data.message
      : 'Không thể xử lý yêu cầu Gmail. Vui lòng thử lại.'
}

export type IntakeStatus =
  | 'UNCLASSIFIED'
  | 'UNASSIGNED'
  | 'PENDING_REVIEW'
  | 'ACCEPTED'
  | 'INVALID'
export interface IntakeItem {
  id: string
  sender: string
  subject: string
  filename: string
  recipients: string[]
  cv_id: string
  recruitment_session_id: string | null
  position: string | null
  intake_code: string | null
  intake_status: IntakeStatus
  routing_reason: string
  imported_at: string
  history?: {
    action: string
    reason: string
    actor_id: string
    actor_name?: string
    session_id: string | null
    created_at: string
  }[]
}
export interface IntakePage {
  items: IntakeItem[]
  total: number
  page: number
  page_size: number
}
export interface IntakeSession {
  id: string
  position: string
  intake_code: string | null
  hr_email?: string
}
export interface IntakeDecision {
  action: 'assign' | 'reject'
  session_id?: string
  reason: string
}
export const intakeApi = {
  async list(
    params: {
      page: number
      page_size: number
      search: string
      status?: IntakeStatus
      view?: 'needs_attention' | 'routed' | 'discarded'
    },
    signal?: AbortSignal,
  ) {
    return (
      await client.get<Envelope<IntakePage>>('/intake', { params, signal })
    ).data.data
  },
  async detail(id: string, signal?: AbortSignal) {
    return (
      await client.get<Envelope<IntakeItem>>(
        `/intake/${encodeURIComponent(id)}`,
        { signal },
      )
    ).data.data
  },
  async sessions(signal?: AbortSignal) {
    return (
      await client.get<Envelope<IntakeSession[]>>('/intake/sessions', {
        signal,
      })
    ).data.data
  },
  async decide(id: string, body: IntakeDecision) {
    return (
      await client.post<Envelope<IntakeItem>>(
        `/intake/${encodeURIComponent(id)}/decision`,
        body,
      )
    ).data.data
  },
  async file(id: string) {
    return (
      await client.get<Blob>(`/intake/${encodeURIComponent(id)}/file`, {
        responseType: 'blob',
        timeout: 60000,
      })
    ).data
  },
}
