import { interviewInvitationRepository } from '@/infrastructure/repositories/InterviewInvitationRepositoryImpl'
import {
  type CandidateEmailHistoryItem,
  type InterviewInvitationPreview,
  type SaveInterviewInvitationDraftPayload,
  type SendInterviewInvitationPayload,
} from '@/domain/models/InterviewInvitation'

export const interviewInvitationApi = {
  getPreview: (
    cvId: string,
    templateId?: string,
    signal?: AbortSignal,
  ): Promise<InterviewInvitationPreview> =>
    interviewInvitationRepository.getPreview(cvId, templateId, signal),

  send: (
    cvId: string,
    payload: SendInterviewInvitationPayload,
    signal?: AbortSignal,
  ): Promise<{ email_id: string; status: string }> =>
    interviewInvitationRepository.send(cvId, payload, signal),

  saveDraft: (
    cvId: string,
    payload: SaveInterviewInvitationDraftPayload,
    signal?: AbortSignal,
  ): Promise<CandidateEmailHistoryItem> =>
    interviewInvitationRepository.saveDraft(cvId, payload, signal),

  listHistory: (
    cvId: string,
    params?: { page?: number; page_size?: number; status?: string },
    signal?: AbortSignal,
  ): Promise<{
    items: CandidateEmailHistoryItem[]
    total: number
    page: number
    page_size: number
  }> =>
    interviewInvitationRepository.listHistory(cvId, params, signal),
}
