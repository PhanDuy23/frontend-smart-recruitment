export type ScreeningStatus = 'PENDING' | 'PASSED' | 'REJECTED'

export type EmailDeliveryStatus =
  | 'QUEUED'
  | 'SENDING'
  | 'SENT'
  | 'FAILED'
  | 'UNKNOWN'

export interface ScreeningData {
  import_id: string
  result: ScreeningStatus
  note: string | null
  screened_by: string | null
  screened_at: string | null
}

export interface ScreeningDecisionPayload {
  result: 'PASSED' | 'REJECTED'
  note?: string
}

export interface PreviewEmailData {
  import_id: string
  session_id: string
  recipient: string | null
  recipient_source: 'CV' | 'EMAIL_SENDER' | null
  subject: string
  body: string
  from_email: string
  reply_to: string
  warning: string
}

export interface SendCvPassedEmailPayload {
  idempotency_key: string
  recipient: string
  subject: string
  body: string
}

export interface CandidateEmailRecord {
  id: string
  import_id: string
  session_id: string
  kind: string
  idempotency_key: string
  mailbox: string
  recipient: string
  subject: string
  body: string
  requested_by: string
  status: EmailDeliveryStatus
  attempts: number
  gmail_message_id: string | null
  rfc_message_id: string
  gmail_thread_id: string | null
  last_error: string | null
  created_at: string
  updated_at: string
  started_at: string | null
  sent_at: string | null
}

export interface EmailHistoryPage {
  items: CandidateEmailRecord[]
  total: number
  page: number
  page_size: number
}

