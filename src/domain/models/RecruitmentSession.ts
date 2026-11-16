/**
 * Recruitment Session domain models — mirror the backend DTOs for recruitment sessions.
 */

export interface RecruitmentSession {
  id: string
  jd_id: string
  jd_role: string | null
  jd_level: string | null
  jd_skills: string[]
  hiring_manager_id: string
  hiring_manager_name: string | null
  assigned_hr_id: string | null
  assigned_hr_name: string | null
  department_id: string | null
  intake_code: string | null
  application_email?: string | null
  headcount: number
  hired_count: number
  pending_cv_count: number
  total_cv_count: number
  salary_min: string | number | null
  salary_max: string | number | null
  currency: string | null
  sla_due_at: string | null
  application_deadline: string | null
  status: 'OPEN' | 'CLOSED'
  created_at: string
  updated_at: string
}

export interface SessionJdDetail {
  id: string
  role: string
  level: string
  skills: string[]
  description?: string | null
  required_experience?: string | null
  min_experience_months?: number | null
  benefits?: string | null
  work_mode: string | null
  work_location: string | null
  employment_type: string | null
  contact_email?: string | null
  contact_phone?: string | null
  application_instructions?: string | null
  status: string
  created_at?: string | null
  updated_at?: string | null
}

export interface SessionDetail extends RecruitmentSession {
  job_description?: SessionJdDetail | null
  hiring_manager?: {
    id: string
    fullname: string | null
    email: string | null
  } | null
  assigned_hr?: {
    id: string
    fullname: string | null
    email: string | null
  } | null
}

export interface SessionCvItem {
  id: string
  cv_id: string
  full_name: string
  email: string | null
  phone: string | null
  title: string
  total_months_of_experience: number | null
  experience_label: string
  skills: string[]
  education: string | null
  summary: string | null
  file_name: string | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  status_label: string
  screening_result?: 'PENDING' | 'PASSED' | 'REJECTED' | null
  screening_note?: string | null
  screened_by?: string | null
  screened_at?: string | null
  imported_at: string | null
}

export interface SessionFormOptions {
  jds: {
    id: string
    role: string
    level: string
    skills: string[]
    status: string
  }[]
  hrs: {
    id: string
    fullname: string
    email: string
  }[]
  interviewers?: {
    id: string
    fullname: string
    email: string
  }[]
}

export interface CreateSessionPayload {
  jd_id: string
  assigned_hr_id?: string | null
  intake_code?: string | null
  headcount: number
  salary_min?: number | null
  salary_max?: number | null
  currency?: string | null
  application_deadline?: string | null
  sla_due_at?: string | null
}

export interface SessionCvDecisionPayload {
  action: 'approve' | 'reject'
  reason?: string
}

export interface SessionCvDecisionResult {
  id: string
  cv_id: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  status_label: string
  hired_count: number
  pending_cv_count: number
  total_cv_count: number
}

