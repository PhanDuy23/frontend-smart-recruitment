import {
  type CandidateEmailRecord,
  type EmailHistoryPage,
  type PreviewEmailData,
  type ScreeningData,
  type ScreeningDecisionPayload,
  type SendCvPassedEmailPayload,
} from '@/domain/models/CandidateEmail'

export interface CandidateEmailRepository {
  getScreening(identity: string, signal?: AbortSignal): Promise<ScreeningData>
  decideScreening(
    identity: string,
    payload: ScreeningDecisionPayload,
  ): Promise<ScreeningData>
  previewCvPassedEmail(
    identity: string,
    signal?: AbortSignal,
  ): Promise<PreviewEmailData>
  sendCvPassedEmail(
    identity: string,
    payload: SendCvPassedEmailPayload,
  ): Promise<CandidateEmailRecord>
  listEmails(
    identity: string,
    page?: number,
    pageSize?: number,
    signal?: AbortSignal,
  ): Promise<EmailHistoryPage>
  retryEmail(identity: string, emailId: string): Promise<CandidateEmailRecord>
}

