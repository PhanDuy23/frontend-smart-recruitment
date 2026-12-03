import HttpClient from '@/infrastructure/http/HttpClient'
import type { HmJd, HmJdInput, HmJdStatus } from '@/domain/models/HmJd'

const client = HttpClient.getAxiosInstance()
const endpoint = 'api/v1/hiring-manager/jds'
type Envelope<T> = { success: boolean; data: T }

/**
 * Normalizes both JD v2 (nested skills_config / experience_range / workplace / contact_info)
 * and legacy flat JD payloads into the frontend HmJd shape.
 */
export function normalizeJdResponse(raw: any): HmJd {
  if (!raw || typeof raw !== 'object') return raw

  const skillsFromConfig: string[] = Array.isArray(raw.skills_config?.skills)
    ? raw.skills_config.skills
    : [
        ...(Array.isArray(raw.skills_config?.must_have_skills)
          ? raw.skills_config.must_have_skills.map((s: any) =>
              typeof s === 'string' ? s : s?.name || s?.canonical || '',
            )
          : []),
        ...(Array.isArray(raw.skills_config?.nice_to_have_skills)
          ? raw.skills_config.nice_to_have_skills.map((s: any) =>
              typeof s === 'string' ? s : s?.name || s?.canonical || '',
            )
          : []),
      ].filter(Boolean)

  const skills: string[] = Array.isArray(raw.skills)
    ? raw.skills
    : skillsFromConfig

  const minExperienceMonths: number | null =
    raw.experience_range?.min_experience_months ??
    raw.min_experience_months ??
    null

  return {
    ...raw,
    id: raw.id,
    role: raw.role ?? '',
    level: raw.level ?? '',
    skills,
    description: raw.description ?? '',
    required_experience: raw.required_experience ?? '',
    min_experience_months: minExperienceMonths,
    status: raw.status,
    created_by: raw.created_by ?? '',
    created_at: raw.created_at ?? '',
    updated_at: raw.updated_at ?? '',
    benefits: raw.benefits ?? null,
    employment_type:
      raw.workplace?.employment_type ?? raw.employment_type ?? null,
    work_location: raw.workplace?.work_location ?? raw.work_location ?? null,
    work_mode: raw.workplace?.work_mode ?? raw.work_mode ?? null,
    contact_email:
      raw.contact_info?.contact_email ?? raw.contact_email ?? null,
    contact_phone:
      raw.contact_info?.contact_phone ?? raw.contact_phone ?? null,
    application_instructions:
      raw.contact_info?.application_instructions ??
      raw.application_instructions ??
      null,
    reason: raw.reason ?? null,
  }
}

/**
 * Converts flat HmJdInput into backend JD v2 CreateJdRequest / UpdateJdRequest payload
 * (which uses extra='forbid').
 */
export function toJdV2Payload(body: HmJdInput) {
  const mustHaveSkills = (body.skills || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100)
    .map((name) => ({
      name: name.slice(0, 100),
      canonical: name.toLowerCase().slice(0, 100),
    }))

  return {
    role: body.role.trim(),
    level: body.level.trim(),
    description: body.description.trim(),
    workplace: {
      employment_type: body.employment_type || null,
      work_mode: body.work_mode || null,
      work_location: body.work_location?.trim() || null,
    },
    experience_range: {
      min_experience_months: body.min_experience_months ?? null,
      max_experience_months: null,
    },
    skills_config: {
      must_have_skills: mustHaveSkills,
      nice_to_have_skills: [],
    },
  }
}

export const hmJdApi = {
  async list(
    params: {
      page: number
      page_size: number
      search: string
      status?: HmJdStatus
    },
    signal?: AbortSignal,
  ) {
    const data = (
      await client.get<
        Envelope<{
          items: HmJd[]
          total: number
          page: number
          page_size: number
        }>
      >(endpoint, { params, signal })
    ).data.data
    return {
      ...data,
      items: (data.items || []).map(normalizeJdResponse),
    }
  },
  async detail(id: string, signal?: AbortSignal) {
    const data = (
      await client.get<Envelope<HmJd>>(
        `${endpoint}/${encodeURIComponent(id)}`,
        { signal },
      )
    ).data.data
    return normalizeJdResponse(data)
  },
  async create(body: HmJdInput) {
    const data = (
      await client.post<Envelope<HmJd>>(endpoint, toJdV2Payload(body))
    ).data.data
    return normalizeJdResponse(data)
  },
  async update(id: string, body: HmJdInput) {
    const data = (
      await client.patch<Envelope<HmJd>>(
        `${endpoint}/${encodeURIComponent(id)}`,
        toJdV2Payload(body),
      )
    ).data.data
    return normalizeJdResponse(data)
  },
  async deleteDraft(id: string) {
    await client.delete(`${endpoint}/${encodeURIComponent(id)}`)
  },
  async submit(id: string) {
    const data = (
      await client.post<Envelope<HmJd>>(
        `${endpoint}/${encodeURIComponent(id)}/submit`,
      )
    ).data.data
    return normalizeJdResponse(data)
  },
  async autoFill(description: string) {
    const data = (
      await client.post<Envelope<HmJd>>(`${endpoint}/auto-fill`, {
        description,
      })
    ).data.data
    return normalizeJdResponse(data)
  },
}

export function hmJdError(error: unknown): string {
  const formatted = error as { error?: { message?: string } }
  return formatted?.error?.message || 'Không thể xử lý JD. Vui lòng thử lại.'
}
