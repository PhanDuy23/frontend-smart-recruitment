import HttpClient from '@/infrastructure/http/HttpClient'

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

export interface SessionDetail extends RecruitmentSession {
  job_description?: {
    id: string
    role: string
    level: string
    skills: string[]
    work_mode: string | null
    work_location: string | null
    employment_type: string | null
    status: string
  } | null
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
}

export interface CreateSessionPayload {
  jd_id: string
  assigned_hr_id?: string | null
  intake_code?: string | null
  headcount: number
  application_deadline?: string | null
  sla_due_at?: string | null
}

const client = HttpClient.getAxiosInstance()
const root = 'api/v1/recruitment-sessions'

type Envelope<T> = { success: boolean; data: T }

export const recruitmentSessionsApi = {
  async list(
    params: {
      page?: number
      page_size?: number
      status?: string
      assigned_hr_id?: string
      jd_id?: string
      search?: string
    } = {},
    signal?: AbortSignal,
  ) {
    return (
      await client.get<
        Envelope<{
          items: RecruitmentSession[]
          total: number
          page: number
          page_size: number
        }>
      >(root, { params, signal })
    ).data.data
  },

  async detail(id: string, signal?: AbortSignal) {
    return (
      await client.get<Envelope<SessionDetail>>(
        `${root}/${encodeURIComponent(id)}`,
        { signal },
      )
    ).data.data
  },

  async options(signal?: AbortSignal) {
    return (
      await client.get<Envelope<SessionFormOptions>>(`${root}/options`, {
        signal,
      })
    ).data.data
  },

  async create(body: CreateSessionPayload) {
    return (await client.post<Envelope<RecruitmentSession>>(root, body)).data
      .data
  },

  async close(id: string) {
    return (
      await client.post<Envelope<RecruitmentSession>>(
        `${root}/${encodeURIComponent(id)}/close`,
      )
    ).data.data
  },

  async listCvs(
    sessionId: string,
    params: { status?: string; search?: string } = {},
    signal?: AbortSignal,
  ) {
    return (
      await client.get<
        Envelope<{
          items: SessionCvItem[]
          total: number
        }>
      >(`${root}/${encodeURIComponent(sessionId)}/cvs`, { params, signal })
    ).data.data
  },

  async publicationPdf(sessionId: string, signal?: AbortSignal) {
    return (
      await client.get<Blob>(
        `${root}/${encodeURIComponent(sessionId)}/jd/pdf`,
        { responseType: 'blob', signal, timeout: 60000 },
      )
    ).data
  },

  async sourceFile(sessionId: string, importId: string, signal?: AbortSignal) {
    return (
      await client.get<Blob>(
        `${root}/${encodeURIComponent(sessionId)}/cvs/${encodeURIComponent(importId)}/file`,
        { responseType: 'blob', signal },
      )
    ).data
  },

  async decideCv(
    sessionId: string,
    importId: string,
    body: { action: 'approve' | 'reject'; reason?: string },
  ) {
    return (
      await client.post<
        Envelope<{
          id: string
          cv_id: string
          status: 'PENDING' | 'APPROVED' | 'REJECTED'
          status_label: string
          hired_count: number
          pending_cv_count: number
          total_cv_count: number
        }>
      >(
        `${root}/${encodeURIComponent(sessionId)}/cvs/${encodeURIComponent(importId)}/decision`,
        body,
      )
    ).data.data
  },
}

export interface JdSessionSummary {
  jd_id: string
  total: number
  session: {
    id: string
    status: 'OPEN' | 'CLOSED'
    intake_code: string | null
    assigned_hr_id: string | null
    assigned_hr_name: string | null
    assigned_hr_email: string | null
    application_deadline: string | null
  } | null
}
