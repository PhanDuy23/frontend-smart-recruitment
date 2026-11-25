export interface EmailTemplate {
  id: string
  name: string
  kind: 'INTERVIEW_INVITATION' | string
  subject: string
  body: string
  is_active: boolean
  is_default: boolean
  created_by?: string | null
  updated_by?: string | null
  created_at?: string
  updated_at?: string
}

export interface TemplateVariable {
  key: string
  label: string
  placeholder: string
}

export interface SaveEmailTemplatePayload {
  name: string
  kind?: string
  subject: string
  body: string
  is_active?: boolean
}

export interface EmailTemplateListResponse {
  items: EmailTemplate[]
  page: number
  page_size: number
  has_next: boolean
}
