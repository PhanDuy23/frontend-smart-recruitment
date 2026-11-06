import {
  type GmailConnection,
  type GmailSyncResult,
  type IntakeDecision,
  type IntakeItem,
  type IntakePage,
  type IntakeSession,
  type IntakeStatus,
  type IntakeView,
} from '@/domain/models/EmailCvIntake'

export interface ListIntakeParams {
  page: number
  page_size: number
  search: string
  status?: IntakeStatus
  view?: IntakeView
}

export interface EmailCvRepository {
  connection(signal?: AbortSignal): Promise<GmailConnection>
  startOAuth(): Promise<{ authorization_url: string; expires_in: number }>
  sync(maxMessages: number, pageToken?: string): Promise<GmailSyncResult>
  listIntake(params: ListIntakeParams, signal?: AbortSignal): Promise<IntakePage>
  intakeDetail(id: string, signal?: AbortSignal): Promise<IntakeItem>
  intakeSessions(signal?: AbortSignal): Promise<IntakeSession[]>
  decideIntake(id: string, body: IntakeDecision): Promise<IntakeItem>
  downloadIntakeFile(id: string): Promise<Blob>
}

