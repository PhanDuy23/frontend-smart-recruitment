import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import {
  type InterviewInvitationPreview,
  type SendInterviewInvitationPayload,
  type SaveInterviewInvitationDraftPayload,
  type CandidateEmailHistoryItem,
} from '@/domain/models/InterviewInvitation'

type Envelope<T> = { success: boolean; data: T }

export const interviewInvitationApi = {
  async getPreview(
    cvId: string,
    templateId?: string,
    signal?: AbortSignal,
  ): Promise<InterviewInvitationPreview> {
    const client = HttpClient.getAxiosInstance()
    const res = await client.get<Envelope<InterviewInvitationPreview>>(
      Endpoints.InterviewInvitations.PREVIEW(cvId),
      {
        params: templateId ? { template_id: templateId } : undefined,
        signal,
      },
    )
    return res.data?.data
  },

  async send(
    cvId: string,
    payload: SendInterviewInvitationPayload,
    signal?: AbortSignal,
  ): Promise<{ email_id: string; status: string }> {
    const client = HttpClient.getAxiosInstance()
    const res = await client.post<Envelope<{ email_id: string; status: string }>>(
      Endpoints.InterviewInvitations.SEND(cvId),
      payload,
      { signal },
    )
    return res.data?.data
  },

  async saveDraft(
    cvId: string,
    payload: SaveInterviewInvitationDraftPayload,
    signal?: AbortSignal,
  ): Promise<CandidateEmailHistoryItem> {
    const client = HttpClient.getAxiosInstance()
    const res = await client.post<Envelope<CandidateEmailHistoryItem>>(
      Endpoints.InterviewInvitations.DRAFTS(cvId),
      payload,
      { signal },
    )
    return res.data?.data
  },

  async listHistory(
    cvId: string,
    params?: { page?: number; page_size?: number; status?: string },
    signal?: AbortSignal,
  ): Promise<{
    items: CandidateEmailHistoryItem[]
    total: number
    page: number
    page_size: number
  }> {
    const client = HttpClient.getAxiosInstance()
    const res = await client.get<
      Envelope<{
        items: CandidateEmailHistoryItem[]
        total: number
        page: number
        page_size: number
      }>
    >(Endpoints.InterviewInvitations.EMAILS(cvId), {
      params,
      signal,
    })
    return res.data?.data || { items: [], total: 0, page: 1, page_size: 20 }
  },
}
