import { emailTemplateRepository } from '@/infrastructure/repositories/EmailTemplateRepositoryImpl'
import {
  type EmailTemplate,
  type EmailTemplateListResponse,
  type SaveEmailTemplatePayload,
  type TemplateVariable,
} from '@/domain/models/EmailTemplate'

export const emailTemplateApi = {
  getVariables: (signal?: AbortSignal): Promise<TemplateVariable[]> =>
    emailTemplateRepository.getVariables(signal),

  list: (
    params?: {
      page?: number
      page_size?: number
      include_inactive?: boolean
    },
    signal?: AbortSignal,
  ): Promise<EmailTemplateListResponse> =>
    emailTemplateRepository.list(params, signal),

  create: (
    payload: SaveEmailTemplatePayload,
    signal?: AbortSignal,
  ): Promise<EmailTemplate> =>
    emailTemplateRepository.create(payload, signal),

  update: (
    id: string,
    payload: SaveEmailTemplatePayload,
    signal?: AbortSignal,
  ): Promise<EmailTemplate> =>
    emailTemplateRepository.update(id, payload, signal),

  setDefault: (id: string, signal?: AbortSignal): Promise<EmailTemplate> =>
    emailTemplateRepository.setDefault(id, signal),
}
