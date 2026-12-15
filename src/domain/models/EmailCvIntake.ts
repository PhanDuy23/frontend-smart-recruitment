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

