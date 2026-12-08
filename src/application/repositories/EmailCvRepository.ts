import {
  type GmailConnection,
  type GmailSyncResult,
} from '@/domain/models/EmailCvIntake'

export interface EmailCvRepository {
  connection(signal?: AbortSignal): Promise<GmailConnection>
  startOAuth(): Promise<{ authorization_url: string; expires_in: number }>
  sync(maxMessages: number, pageToken?: string): Promise<GmailSyncResult>
}

