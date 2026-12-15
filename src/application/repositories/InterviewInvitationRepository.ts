import {
  type CandidateEmailHistoryItem,
  type InterviewInvitationPreview,
  type SaveInterviewInvitationDraftPayload,
  type SendInterviewInvitationPayload,
} from '@/domain/models/InterviewInvitation'

export interface InterviewInvitationRepository {
  getPreview: (
    cvId: string,
    templateId?: string,
    signal?: AbortSignal,
  ) => Promise<InterviewInvitationPreview>
  send: (
    cvId: string,
    payload: SendInterviewInvitationPayload,
    signal?: AbortSignal,
  ) => Promise<{ email_id: string; status: string }>
  saveDraft: (
    cvId: string,
    payload: SaveInterviewInvitationDraftPayload,
    signal?: AbortSignal,
  ) => Promise<CandidateEmailHistoryItem>
  listHistory: (
    cvId: string,
    params?: { page?: number; page_size?: number; status?: string },
    signal?: AbortSignal,
  ) => Promise<{
    items: CandidateEmailHistoryItem[]
    total: number
    page: number
    page_size: number
  }>
}
