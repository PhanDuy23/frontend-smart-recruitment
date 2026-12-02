/**
 * Email CV Intake domain models — mirror the backend DTOs for Gmail intake and syncing.
 */

export interface GmailAutoSyncStatus {
  enabled: boolean
  interval_seconds: number
  phase: string
  last_checked_at?: string | null
  last_success_at?: string | null
  next_poll_at?: string | null
  last_error?: string | null
}

export interface GmailConnection {
  configured: boolean
  connected: boolean
  mailbox: string
  requires_reconnect: boolean
  connected_at?: string
  access_token_expires_at?: string
  auto_sync?: GmailAutoSyncStatus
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

export type IntakeStatus =
  | 'UNCLASSIFIED'
  | 'UNASSIGNED'
  | 'PENDING_REVIEW'
  | 'ACCEPTED'
  | 'INVALID'

export type IntakeView = 'needs_attention' | 'routed' | 'discarded'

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
  hr_email?: string | null
}

export interface IntakeDecision {
  action: 'assign' | 'reject'
  session_id?: string
  reason: string
}

