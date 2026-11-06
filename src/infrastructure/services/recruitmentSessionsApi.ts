/**
 * Legacy service adapter — delegates to RecruitmentSessionRepositoryImpl.
 * Re-exports domain models for backwards compatibility.
 */

import { RecruitmentSessionRepositoryImpl } from '@/infrastructure/repositories/RecruitmentSessionRepositoryImpl'

export {
  type RecruitmentSession,
  type SessionJdDetail,
  type SessionDetail,
  type SessionCvItem,
  type SessionFormOptions,
  type CreateSessionPayload,
} from '@/domain/models/RecruitmentSession'

export const recruitmentSessionsApi = RecruitmentSessionRepositoryImpl()
