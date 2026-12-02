export type HmJdStatus =
  | 'DRAFT'
  | 'PENDING_COMPLETION'
  | 'COMPLETED'
  | 'PENDING_HR'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'REQUESTED_CHANGES'
export interface HmJdInput {
  role: string
  level: string
  skills: string[]
  description: string
  required_experience: string
  min_experience_months: number | null
  employment_type?: string | null
  work_mode?: string | null
  work_location?: string | null
}
export interface HmJd extends HmJdInput {
  id: string
  status: HmJdStatus
  created_by: string
  created_at: string
  updated_at: string
  contact_email: string | null
  contact_phone: string | null
  application_instructions: string | null
  benefits: string | null
  employment_type: string | null
  work_location: string | null
  work_mode: string | null
  reason: string | null
}
