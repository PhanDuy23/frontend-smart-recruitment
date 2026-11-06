import {
  type CreateSessionPayload,
  type RecruitmentSession,
  type SessionCvDecisionPayload,
  type SessionCvDecisionResult,
  type SessionCvItem,
  type SessionDetail,
  type SessionFormOptions,
} from '@/domain/models/RecruitmentSession'

export interface ListSessionsParams {
  page?: number
  page_size?: number
  status?: string
  assigned_hr_id?: string
  search?: string
}

export interface ListSessionsResult {
  items: RecruitmentSession[]
  total: number
  page: number
  page_size: number
}

export interface ListSessionCvsParams {
  status?: string
  search?: string
}

export interface ListSessionCvsResult {
  items: SessionCvItem[]
  total: number
}

export interface RecruitmentSessionRepository {
  list(
    params?: ListSessionsParams,
    signal?: AbortSignal,
  ): Promise<ListSessionsResult>
  detail(id: string, signal?: AbortSignal): Promise<SessionDetail>
  downloadJdPdf(id: string): Promise<Blob>
  options(signal?: AbortSignal): Promise<SessionFormOptions>
  create(body: CreateSessionPayload): Promise<RecruitmentSession>
  close(id: string): Promise<RecruitmentSession>
  listCvs(
    sessionId: string,
    params?: ListSessionCvsParams,
    signal?: AbortSignal,
  ): Promise<ListSessionCvsResult>
  decideCv(
    sessionId: string,
    importId: string,
    body: SessionCvDecisionPayload,
  ): Promise<SessionCvDecisionResult>
  downloadCvFile(sessionId: string, importId: string): Promise<Blob>
}

