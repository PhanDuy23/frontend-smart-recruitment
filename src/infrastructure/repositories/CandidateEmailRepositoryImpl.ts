import {
  type CandidateEmailRecord,
  type EmailHistoryPage,
  type PreviewEmailData,
  type ScreeningData,
  type ScreeningDecisionPayload,
  type SendCvPassedEmailPayload,
} from '@/domain/models/CandidateEmail'
import { type CandidateEmailRepository } from '@/application/repositories/CandidateEmailRepository'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'

type Envelope<T> = { success: boolean; data: T }

export const CandidateEmailRepositoryImpl = (): CandidateEmailRepository => {
  const client = HttpClient.getAxiosInstance()

  return {
    async getScreening(identity: string, signal?: AbortSignal): Promise<ScreeningData> {
      const res = await client.get<Envelope<ScreeningData>>(
        Endpoints.Applications.SCREENING(identity),
        { signal },
      )
      return res.data.data
    },

    async decideScreening(
      identity: string,
      payload: ScreeningDecisionPayload,
    ): Promise<ScreeningData> {
      const res = await client.post<Envelope<ScreeningData>>(
        Endpoints.Applications.SCREENING(identity),
        payload,
      )
      return res.data.data
    },

    async previewCvPassedEmail(
      identity: string,
      signal?: AbortSignal,
    ): Promise<PreviewEmailData> {
      const res = await client.get<Envelope<PreviewEmailData>>(
        Endpoints.Applications.PREVIEW_PASSED_EMAIL(identity),
        { signal },
      )
      return res.data.data
    },

    async sendCvPassedEmail(
      identity: string,
      payload: SendCvPassedEmailPayload,
    ): Promise<CandidateEmailRecord> {
      const res = await client.post<Envelope<CandidateEmailRecord>>(
        Endpoints.Applications.SEND_PASSED_EMAIL(identity),
        payload,
      )
      return res.data.data
    },

    async listEmails(
      identity: string,
      page = 1,
      pageSize = 20,
      signal?: AbortSignal,
    ): Promise<EmailHistoryPage> {
      const res = await client.get<Envelope<EmailHistoryPage>>(
        Endpoints.Applications.EMAILS(identity),
        {
          params: { page, page_size: pageSize },
          signal,
        },
      )
      return res.data.data
    },

    async retryEmail(identity: string, emailId: string): Promise<CandidateEmailRecord> {
      const res = await client.post<Envelope<CandidateEmailRecord>>(
        Endpoints.Applications.RETRY_EMAIL(identity, emailId),
      )
      return res.data.data
    },
  }
}

