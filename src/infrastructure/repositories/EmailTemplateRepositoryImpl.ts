import { type EmailTemplateRepository } from '@/application/repositories/EmailTemplateRepository'
import {
  type EmailTemplate,
  type EmailTemplateListResponse,
  type SaveEmailTemplatePayload,
  type TemplateVariable,
} from '@/domain/models/EmailTemplate'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'

type Envelope<T> = { success: boolean; data: T }

export const EmailTemplateRepositoryImpl = (): EmailTemplateRepository => {
  const client = HttpClient.getAxiosInstance()

  return {
    getVariables: async (signal?: AbortSignal): Promise<TemplateVariable[]> => {
      const res = await client.get<Envelope<TemplateVariable[]>>(
        Endpoints.EmailTemplates.VARIABLES,
        { signal },
      )
      return res.data?.data || []
    },

    list: async (
      params?: {
        page?: number
        page_size?: number
        include_inactive?: boolean
      },
      signal?: AbortSignal,
    ): Promise<EmailTemplateListResponse> => {
      const res = await client.get<Envelope<EmailTemplateListResponse>>(
        Endpoints.EmailTemplates.ROOT,
        {
          params: {
            page: params?.page ?? 1,
            page_size: params?.page_size ?? 20,
            include_inactive: params?.include_inactive ?? false,
          },
          signal,
        },
      )
      return (
        res.data?.data || {
          items: [],
          page: 1,
          page_size: 20,
          has_next: false,
        }
      )
    },

    create: async (
      payload: SaveEmailTemplatePayload,
      signal?: AbortSignal,
    ): Promise<EmailTemplate> => {
      const res = await client.post<Envelope<EmailTemplate>>(
        Endpoints.EmailTemplates.ROOT,
        {
          name: payload.name,
          kind: payload.kind || 'INTERVIEW_INVITATION',
          subject: payload.subject,
          body: payload.body,
          is_active: payload.is_active ?? true,
        },
        { signal },
      )
      return res.data?.data
    },

    update: async (
      id: string,
      payload: SaveEmailTemplatePayload,
      signal?: AbortSignal,
    ): Promise<EmailTemplate> => {
      const res = await client.put<Envelope<EmailTemplate>>(
        Endpoints.EmailTemplates.DETAIL(id),
        {
          name: payload.name,
          kind: payload.kind || 'INTERVIEW_INVITATION',
          subject: payload.subject,
          body: payload.body,
          is_active: payload.is_active ?? true,
        },
        { signal },
      )
      return res.data?.data
    },

    setDefault: async (id: string, signal?: AbortSignal): Promise<EmailTemplate> => {
      const res = await client.post<Envelope<EmailTemplate>>(
        Endpoints.EmailTemplates.DEFAULT(id),
        {},
        { signal },
      )
      return res.data?.data
    },
  }
}

export const emailTemplateRepository = EmailTemplateRepositoryImpl()
