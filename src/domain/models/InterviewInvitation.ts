export interface InterviewInvitationPreview {
  cv_id: string
  session_id: string
  recipient: string | null
  template_id: string
  template_name: string
  subject: string
  body: string
  variables: Record<string, string | null>
  from_email: string
  reply_to: string
  content_type: string
  warning?: string
}

export interface SendInterviewInvitationPayload {
  idempotency_key: string
  recipient: string
  subject: string
  body: string
}

export interface SaveInterviewInvitationDraftPayload {
  idempotency_key: string
  recipient?: string | null
  subject?: string
  body?: string
}

export interface CandidateEmailHistoryItem {
  id: string
  cv_id?: string
  import_id?: string
  session_id: string
  recipient: string
  subject: string
  body: string
  status: 'DRAFT' | 'QUEUED' | 'SENDING' | 'SENT' | 'FAILED' | 'UNKNOWN' | 'CANCELLED'
  revision: number
  mailbox?: string
  attempts?: number
  last_error?: string | null
  started_at?: string | null
  sent_at?: string | null
  created_at: string
  updated_at: string
}
