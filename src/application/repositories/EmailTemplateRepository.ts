import {
  type EmailTemplate,
  type EmailTemplateListResponse,
  type SaveEmailTemplatePayload,
  type TemplateVariable,
} from '@/domain/models/EmailTemplate'

export interface EmailTemplateRepository {
  getVariables: (signal?: AbortSignal) => Promise<TemplateVariable[]>
  list: (
    params?: {
      page?: number
      page_size?: number
      include_inactive?: boolean
    },
    signal?: AbortSignal,
  ) => Promise<EmailTemplateListResponse>
  create: (
    payload: SaveEmailTemplatePayload,
    signal?: AbortSignal,
  ) => Promise<EmailTemplate>
  update: (
    id: string,
    payload: SaveEmailTemplatePayload,
    signal?: AbortSignal,
  ) => Promise<EmailTemplate>
  setDefault: (id: string, signal?: AbortSignal) => Promise<EmailTemplate>
}
