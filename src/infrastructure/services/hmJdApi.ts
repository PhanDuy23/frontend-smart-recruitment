import HttpClient from '@/infrastructure/http/HttpClient'
import type {
  AutoFillJdResponse,
  CertificationsRequirementDTO,
  EducationRequirementDTO,
  HmJd,
  HmJdInput,
  HmJdStatus,
  LanguageRequirementDTO,
  MustHaveSkillDTO,
  NiceToHaveSkillDTO,
  ScoringWeightsDTO,
  SkillOrGroupDTO,
} from '@/domain/models/HmJd'
import {
  DEFAULT_SCORING_WEIGHTS,
  toCanonicalSkill,
} from '@/presentation/features/job-descriptions/constants'

const client = HttpClient.getAxiosInstance()
const endpoint = 'api/v1/hiring-manager/jds'
type Envelope<T> = { success: boolean; data: T }

function normalizeMustHaveSkills(raw: any): MustHaveSkillDTO[] {
  const list = raw?.skills_config?.must_have_skills
  if (Array.isArray(list)) {
    return list
      .map((item: any): MustHaveSkillDTO | null => {
        if (typeof item === 'string') {
          const name = item.trim()
          if (!name) return null
          return {
            name: name.slice(0, 100),
            canonical: toCanonicalSkill(name),
            min_proficiency: null,
          }
        }
        const name = String(item?.name || item?.canonical || '').trim()
        if (!name) return null
        const canonical =
          String(item?.canonical || '').trim() || toCanonicalSkill(name)
        const prof = item?.min_proficiency
        return {
          name: name.slice(0, 100),
          canonical: canonical.slice(0, 100),
          min_proficiency:
            prof === 'basic' || prof === 'working' || prof === 'strong'
              ? prof
              : null,
        }
      })
      .filter((x): x is MustHaveSkillDTO => x !== null)
  }
  if (Array.isArray(raw?.skills)) {
    return raw.skills
      .map((s: any) => String(s || '').trim())
      .filter(Boolean)
      .map((name: string) => ({
        name: name.slice(0, 100),
        canonical: toCanonicalSkill(name),
        min_proficiency: null,
      }))
  }
  return []
}

function normalizeSkillOrGroups(raw: any): SkillOrGroupDTO[] {
  const list = raw?.skills_config?.skill_or_groups
  if (!Array.isArray(list)) return []
  return list
    .map((group: any): SkillOrGroupDTO | null => {
      const groupName = String(group?.group_name || '').trim()
      if (!groupName) return null
      const minMatchRaw = Number(group?.min_match)
      const min_match =
        Number.isFinite(minMatchRaw) && minMatchRaw > 0 ? minMatchRaw : 1
      const options = Array.isArray(group?.options)
        ? group.options
            .map((branch: unknown) =>
              Array.isArray(branch)
                ? branch
                    .map((s) => String(s || '').trim())
                    .filter(Boolean)
                    .slice(0, 20)
                : [],
            )
            .filter((branch: string[]) => branch.length > 0)
            .slice(0, 20)
        : []
      if (!options.length) return null
      return {
        group_name: groupName.slice(0, 100),
        min_match,
        options,
      }
    })
    .filter((x): x is SkillOrGroupDTO => x !== null)
    .slice(0, 30)
}

function normalizeNiceToHaveSkills(raw: any): NiceToHaveSkillDTO[] {
  const list = raw?.skills_config?.nice_to_have_skills
  if (!Array.isArray(list)) return []
  return list
    .map((item: any): NiceToHaveSkillDTO | null => {
      if (typeof item === 'string') {
        const name = item.trim()
        if (!name) return null
        return {
          name: name.slice(0, 100),
          canonical: toCanonicalSkill(name),
        }
      }
      const name = String(item?.name || item?.canonical || '').trim()
      if (!name) return null
      const canonical =
        String(item?.canonical || '').trim() || toCanonicalSkill(name)
      return {
        name: name.slice(0, 100),
        canonical: canonical.slice(0, 100),
      }
    })
    .filter((x): x is NiceToHaveSkillDTO => x !== null)
}

function normalizeEducation(raw: any): EducationRequirementDTO {
  const edu = raw?.education
  const degree = edu?.required_degree
  return {
    required_degree:
      degree === 'none' ||
      degree === 'college' ||
      degree === 'bachelor' ||
      degree === 'master' ||
      degree === 'phd'
        ? degree
        : 'none',
    preferred_majors: Array.isArray(edu?.preferred_majors)
      ? edu.preferred_majors
          .map((m: any) => String(m || '').trim())
          .filter(Boolean)
      : [],
    is_strict: Boolean(edu?.is_strict),
  }
}

function normalizeLanguages(raw: any): LanguageRequirementDTO[] {
  if (!Array.isArray(raw?.languages)) return []
  return raw.languages
    .map((item: any): LanguageRequirementDTO | null => {
      const language = String(item?.language || '').trim()
      if (!language) return null
      const rt = item?.requirement_type
      return {
        language: language.slice(0, 100),
        requirement_type:
          rt === 'required' ||
          rt === 'preferred_communication' ||
          rt === 'preferred_reading' ||
          rt === 'none'
            ? rt
            : 'none',
        min_level: item?.min_level ? String(item.min_level).trim() : null,
      }
    })
    .filter(
      (x: LanguageRequirementDTO | null): x is LanguageRequirementDTO =>
        x !== null,
    )
}

function normalizeCertifications(raw: any): CertificationsRequirementDTO {
  const certs = raw?.certifications
  return {
    required: Array.isArray(certs?.required)
      ? certs.required.map((c: any) => String(c || '').trim()).filter(Boolean)
      : [],
    preferred: Array.isArray(certs?.preferred)
      ? certs.preferred.map((c: any) => String(c || '').trim()).filter(Boolean)
      : [],
  }
}

function normalizeScoringWeights(raw: any): ScoringWeightsDTO {
  const w = raw?.scoring_weights
  const num = (v: any, fallback: number) => {
    const parsed = Number(v)
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1
      ? parsed
      : fallback
  }
  return {
    tech_skills: num(w?.tech_skills, DEFAULT_SCORING_WEIGHTS.tech_skills),
    experience_depth: num(
      w?.experience_depth,
      DEFAULT_SCORING_WEIGHTS.experience_depth,
    ),
    domain_semantic: num(
      w?.domain_semantic,
      DEFAULT_SCORING_WEIGHTS.domain_semantic,
    ),
    education: num(w?.education, DEFAULT_SCORING_WEIGHTS.education),
    language_cert: num(w?.language_cert, DEFAULT_SCORING_WEIGHTS.language_cert),
  }
}

/**
 * Normalizes backend JD v2 responses (nested workplace, experience_range, skills_config,
 * education, languages, certifications, scoring_weights, contact_info) and legacy payloads
 * into the unified HmJd domain model with flat convenience aliases.
 */
export function normalizeJdResponse(raw: any): HmJd {
  if (!raw || typeof raw !== 'object') return raw

  const mustHaveSkills = normalizeMustHaveSkills(raw)
  const niceToHaveSkills = normalizeNiceToHaveSkills(raw)
  const skillOrGroups = normalizeSkillOrGroups(raw)
  const flatSkills: string[] = Array.isArray(raw.skills_config?.skills)
    ? raw.skills_config.skills
    : Array.isArray(raw.skills)
      ? raw.skills
      : [
          ...mustHaveSkills.map((s) => s.name),
          ...niceToHaveSkills.map((s) => s.name),
        ]

  const minExperienceMonths: number | null =
    raw.experience_range?.min_experience_months ??
    raw.min_experience_months ??
    null
  const maxExperienceMonths: number | null =
    raw.experience_range?.max_experience_months ??
    raw.max_experience_months ??
    null

  const employmentType =
    raw.workplace?.employment_type ?? raw.employment_type ?? null
  const workMode = raw.workplace?.work_mode ?? raw.work_mode ?? null
  const workLocation = raw.workplace?.work_location ?? raw.work_location ?? null

  const contactEmail =
    raw.contact_info?.contact_email ?? raw.contact_email ?? null
  const contactPhone =
    raw.contact_info?.contact_phone ?? raw.contact_phone ?? null
  const applicationInstructions =
    raw.contact_info?.application_instructions ??
    raw.application_instructions ??
    null

  return {
    id: raw.id ?? '',
    role: raw.role ?? '',
    level: raw.level ?? '',
    workplace: {
      employment_type: employmentType,
      work_mode: workMode,
      work_location: workLocation,
    },
    experience_range: {
      min_experience_months: minExperienceMonths,
      max_experience_months: maxExperienceMonths,
    },
    skills_config: {
      must_have_skills: mustHaveSkills,
      nice_to_have_skills: niceToHaveSkills,
      ...(skillOrGroups.length ? { skill_or_groups: skillOrGroups } : {}),
      skills: flatSkills,
    },
    domains: Array.isArray(raw.domains)
      ? raw.domains.map((d: any) => String(d || '').trim()).filter(Boolean)
      : [],
    technical_focus: Array.isArray(raw.technical_focus)
      ? raw.technical_focus
          .map((t: any) => String(t || '').trim())
          .filter(Boolean)
      : [],
    description: raw.description ?? '',
    required_experience: raw.required_experience ?? '',
    benefits: raw.benefits ?? null,
    education: normalizeEducation(raw),
    languages: normalizeLanguages(raw),
    certifications: normalizeCertifications(raw),
    scoring_weights: normalizeScoringWeights(raw),
    contact_info: {
      contact_email: contactEmail,
      contact_phone: contactPhone,
      application_instructions: applicationInstructions,
    },
    status: raw.status ?? 'DRAFT',
    parse_status: raw.parse_status ?? 'PENDING',
    reason: raw.reason ?? null,
    created_by: raw.created_by ?? '',
    created_at: raw.created_at ?? '',
    updated_at: raw.updated_at ?? '',

    // Flat compatibility aliases
    skills: flatSkills,
    min_experience_months: minExperienceMonths,
    max_experience_months: maxExperienceMonths,
    employment_type: employmentType,
    work_mode: workMode,
    work_location: workLocation,
    contact_email: contactEmail,
    contact_phone: contactPhone,
    application_instructions: applicationInstructions,
  }
}

/**
 * Converts HmJdInput into the exact JD v2 CreateJdRequest / UpdateJdRequest payload.
 */
export function toJdV2Payload(body: HmJdInput) {
  const mustHaveSkills = (body.skills_config?.must_have_skills || [])
    .map((s) => {
      const name = s.name.trim().slice(0, 100)
      if (!name) return null
      return {
        name,
        canonical: (s.canonical.trim() || toCanonicalSkill(name)).slice(0, 100),
        min_proficiency: s.min_proficiency || null,
      }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 100)

  const niceToHaveSkills = (body.skills_config?.nice_to_have_skills || [])
    .map((s) => {
      const name = s.name.trim().slice(0, 100)
      if (!name) return null
      return {
        name,
        canonical: (s.canonical.trim() || toCanonicalSkill(name)).slice(0, 100),
      }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 100)

  const skillOrGroups = (body.skills_config?.skill_or_groups || [])
    .map((group) => {
      const group_name = String(group.group_name || '').trim().slice(0, 100)
      if (!group_name) return null
      const min_match =
        Number.isFinite(group.min_match) && group.min_match > 0
          ? Math.min(10, Math.floor(group.min_match))
          : 1
      const options = (group.options || [])
        .map((branch) =>
          (branch || [])
            .map((s) => String(s || '').trim().slice(0, 100))
            .filter(Boolean)
            .slice(0, 20),
        )
        .filter((branch) => branch.length > 0)
        .slice(0, 20)
      if (!options.length) return null
      return { group_name, min_match, options }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 30)

  const languages = (body.languages || [])
    .map((lang) => {
      const name = lang.language.trim().slice(0, 100)
      if (!name) return null
      return {
        language: name,
        requirement_type: lang.requirement_type || 'none',
        min_level: lang.min_level?.trim() || null,
      }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 10)

  const clampWeight = (v: number) =>
    Math.min(1, Math.max(0, Math.round(v * 100) / 100))

  return {
    role: body.role.trim().slice(0, 255),
    level: body.level.trim().slice(0, 50),
    workplace: {
      employment_type: body.workplace?.employment_type || null,
      work_mode: body.workplace?.work_mode || null,
      work_location: body.workplace?.work_location?.trim() || null,
    },
    experience_range: {
      min_experience_months:
        body.experience_range?.min_experience_months ?? null,
      max_experience_months:
        body.experience_range?.max_experience_months ?? null,
    },
    skills_config: {
      must_have_skills: mustHaveSkills,
      nice_to_have_skills: niceToHaveSkills,
      skill_or_groups: skillOrGroups,
    },
    domains: (body.domains || [])
      .map((d) => d.trim())
      .filter(Boolean)
      .slice(0, 20),
    technical_focus: (body.technical_focus || [])
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 30),
    description: body.description.trim().slice(0, 20000),
    education: {
      required_degree: body.education?.required_degree || 'none',
      preferred_majors: (body.education?.preferred_majors || [])
        .map((m) => m.trim())
        .filter(Boolean)
        .slice(0, 20),
      is_strict: Boolean(body.education?.is_strict),
    },
    languages,
    certifications: {
      required: (body.certifications?.required || [])
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 20),
      preferred: (body.certifications?.preferred || [])
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 20),
    },
    ...(body.scoring_weights
      ? {
          scoring_weights: {
            tech_skills: clampWeight(body.scoring_weights.tech_skills),
            experience_depth: clampWeight(
              body.scoring_weights.experience_depth,
            ),
            domain_semantic: clampWeight(body.scoring_weights.domain_semantic),
            education: clampWeight(body.scoring_weights.education),
            language_cert: clampWeight(body.scoring_weights.language_cert),
          },
        }
      : {}),
  }
}

export function normalizeAutoFillResponse(raw: any): AutoFillJdResponse {
  const mustHaveSkills = normalizeMustHaveSkills(raw)
  const niceToHaveSkills = normalizeNiceToHaveSkills(raw)
  const skillOrGroups = normalizeSkillOrGroups(raw)
  return {
    role: raw?.role ?? '',
    level: raw?.level ?? null,
    workplace: {
      employment_type:
        raw?.workplace?.employment_type ?? raw?.employment_type ?? null,
      work_mode: raw?.workplace?.work_mode ?? raw?.work_mode ?? null,
      work_location:
        raw?.workplace?.work_location ?? raw?.work_location ?? null,
    },
    experience_range: {
      min_experience_months:
        raw?.experience_range?.min_experience_months ??
        raw?.min_experience_months ??
        null,
      max_experience_months:
        raw?.experience_range?.max_experience_months ??
        raw?.max_experience_months ??
        null,
    },
    skills_config: {
      must_have_skills: mustHaveSkills,
      nice_to_have_skills: niceToHaveSkills,
      ...(skillOrGroups.length ? { skill_or_groups: skillOrGroups } : {}),
      skills: [
        ...mustHaveSkills.map((s) => s.name),
        ...niceToHaveSkills.map((s) => s.name),
      ],
    },
    domains: Array.isArray(raw?.domains)
      ? raw.domains.map((d: any) => String(d || '').trim()).filter(Boolean)
      : [],
    technical_focus: Array.isArray(raw?.technical_focus)
      ? raw.technical_focus
          .map((t: any) => String(t || '').trim())
          .filter(Boolean)
      : [],
    education: normalizeEducation(raw),
    languages: normalizeLanguages(raw),
    certifications: normalizeCertifications(raw),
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
  async autoFill(description: string): Promise<AutoFillJdResponse> {
    const data = (
      await client.post<Envelope<AutoFillJdResponse>>(`${endpoint}/auto-fill`, {
        description,
      })
    ).data.data
    return normalizeAutoFillResponse(data)
  },
}

export function hmJdError(error: unknown): string {
  const formatted = error as { error?: { message?: string } }
  return formatted?.error?.message || 'Không thể xử lý JD. Vui lòng thử lại.'
}
