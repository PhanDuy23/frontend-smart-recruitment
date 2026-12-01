import { type InterviewInvitationRepository } from '@/application/repositories/InterviewInvitationRepository'
import {
  type CandidateEmailHistoryItem,
  type InterviewInvitationPreview,
  type SaveInterviewInvitationDraftPayload,
  type SendInterviewInvitationPayload,
} from '@/domain/models/InterviewInvitation'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'

type Envelope<T> = { success: boolean; data: T }

export const InterviewInvitationRepositoryImpl =
  (): InterviewInvitationRepository => {
    const client = HttpClient.getAxiosInstance()

    return {
      getPreview: async (
        cvId: string,
        templateId?: string,
        signal?: AbortSignal,
      ): Promise<InterviewInvitationPreview> => {
        const res = await client.get<Envelope<InterviewInvitationPreview>>(
          Endpoints.InterviewInvitations.PREVIEW(cvId),
          {
            params: templateId ? { template_id: templateId } : undefined,
            signal,
          },
        )
        return res.data?.data
      },

      send: async (
        cvId: string,
        payload: SendInterviewInvitationPayload,
        signal?: AbortSignal,
      ): Promise<{ email_id: string; status: string }> => {
        const res = await client.post<
          Envelope<{ email_id: string; status: string }>
        >(Endpoints.InterviewInvitations.SEND(cvId), payload, { signal })
        return res.data?.data
      },

      saveDraft: async (
        cvId: string,
        payload: SaveInterviewInvitationDraftPayload,
        signal?: AbortSignal,
      ): Promise<CandidateEmailHistoryItem> => {
        const res = await client.post<Envelope<CandidateEmailHistoryItem>>(
          Endpoints.InterviewInvitations.DRAFTS(cvId),
          payload,
          { signal },
        )
        return res.data?.data
      },

      listHistory: async (
        cvId: string,
        params?: { page?: number; page_size?: number; status?: string },
        signal?: AbortSignal,
      ): Promise<{
        items: CandidateEmailHistoryItem[]
        total: number
        page: number
        page_size: number
      }> => {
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
  }

export const interviewInvitationRepository = InterviewInvitationRepositoryImpl()
