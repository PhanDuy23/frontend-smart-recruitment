export type JdStatus =
  | 'DRAFT'
  | 'PENDING_COMPLETION'
  | 'COMPLETED'
  | 'APPROVED'
  | 'REJECTED'
  | 'REQUESTED_CHANGES'

/** Kept for backwards compatibility with legacy dashboard status maps */
export type HmJdStatus = JdStatus | 'PENDING_HR' | 'PENDING'

export type HrTransitionStatus =
  | 'COMPLETED'
  | 'APPROVED'
  | 'REJECTED'
  | 'REQUESTED_CHANGES'

export type ParseStatus = 'PENDING' | 'PARSED' | 'VERIFIED_BY_HR' | 'FAILED'

export type EmploymentType =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'INTERNSHIP'
  | 'CONTRACT'
  | 'FREELANCE'

export type WorkMode = 'ONSITE' | 'HYBRID' | 'REMOTE'

export type SkillProficiency = 'basic' | 'working' | 'strong'

export type RequiredDegree = 'none' | 'college' | 'bachelor' | 'master' | 'phd'

export type LanguageRequirementType =
  | 'required'
  | 'preferred_communication'
  | 'preferred_reading'
  | 'none'

export type LanguageMinLevel =
  | 'beginner'
  | 'elementary'
  | 'intermediate'
  | 'advanced'
  | 'fluent'
  | 'native'

export interface WorkplaceDTO {
  employment_type: EmploymentType | null
  work_mode: WorkMode | null
  work_location: string | null
}

export interface ExperienceRangeDTO {
  min_experience_months: number | null
  max_experience_months: number | null
}

export interface MustHaveSkillDTO {
  name: string
  canonical: string
  min_proficiency?: SkillProficiency | null
}

export interface NiceToHaveSkillDTO {
  name: string
  canonical: string
}

/** One OR skill group: candidate must satisfy `min_match` branches (usually 1). */
export interface SkillOrGroupDTO {
  group_name: string
  min_match: number
  /** Each inner array is one OR branch (skills AND-ed within the branch). */
  options: string[][]
}

export interface SkillsConfigDTO {
  must_have_skills: MustHaveSkillDTO[]
  nice_to_have_skills: NiceToHaveSkillDTO[]
  skill_or_groups?: SkillOrGroupDTO[]
  /** Flat compatibility list synthesized by backend/normalizer */
  skills?: string[]
}

export interface EducationRequirementDTO {
  required_degree: RequiredDegree
  preferred_majors: string[]
  is_strict: boolean
}

export interface LanguageRequirementDTO {
  language: string
  requirement_type: LanguageRequirementType
  min_level: string | null
}

export interface CertificationsRequirementDTO {
  required: string[]
  preferred: string[]
}

export interface ScoringWeightsDTO {
  tech_skills: number
  experience_depth: number
  domain_semantic: number
  education: number
  language_cert: number
}

export interface ContactInfoDTO {
  contact_email: string | null
  contact_phone: string | null
  application_instructions: string | null
}

/** Hiring Manager Create / Update JD v2 input */
export interface HmJdInput {
  role: string
  level: string
  workplace: WorkplaceDTO
  experience_range: ExperienceRangeDTO
  skills_config: SkillsConfigDTO
  domains: string[]
  technical_focus: string[]
  description: string
  education: EducationRequirementDTO
  languages: LanguageRequirementDTO[]
  certifications: CertificationsRequirementDTO
  /** Optional — backend auto-populates default ScoringWeightsDTO when omitted */
  scoring_weights?: ScoringWeightsDTO
}

/** Response of POST /api/v1/hiring-manager/jds/auto-fill (not yet persisted to DB) */
export interface AutoFillJdResponse {
  role: string
  level: string | null
  workplace: WorkplaceDTO
  experience_range: ExperienceRangeDTO
  skills_config: SkillsConfigDTO
  domains: string[]
  technical_focus: string[]
  education: EducationRequirementDTO
  languages: LanguageRequirementDTO[]
  certifications: CertificationsRequirementDTO
}

/** HR Manager PATCH /recruitment-info payload */
export interface HrRecruitmentInfoPayload {
  benefits: string | null
  contact_email: string | null
  contact_phone: string | null
  application_instructions: string | null
}

/** Normalized JD v2 entity with flat compatibility fields for existing consumers */
export interface HmJd {
  id: string
  role: string
  level: string
  workplace: WorkplaceDTO
  experience_range: ExperienceRangeDTO
  skills_config: SkillsConfigDTO
  domains: string[]
  technical_focus: string[]
  description: string
  required_experience: string
  benefits: string | null
  education: EducationRequirementDTO
  languages: LanguageRequirementDTO[]
  certifications: CertificationsRequirementDTO
  scoring_weights: ScoringWeightsDTO
  contact_info: ContactInfoDTO
  status: HmJdStatus
  parse_status: ParseStatus
  reason: string | null
  created_by: string
  created_at: string
  updated_at: string

  // Flat convenience aliases (populated by normalizeJdResponse)
  skills: string[]
  min_experience_months: number | null
  max_experience_months: number | null
  employment_type: EmploymentType | null
  work_mode: WorkMode | null
  work_location: string | null
  contact_email: string | null
  contact_phone: string | null
  application_instructions: string | null
}

export interface JdSessionSummaryItem {
  id: string
  status: 'OPEN' | 'CLOSED' | string
  intake_code: string | null
  assigned_hr_id: string | null
  assigned_hr_name: string | null
  assigned_hr_email: string | null
  application_deadline: string | null
}

export interface JdSessionSummary {
  jd_id: string
  total: number
  session: JdSessionSummaryItem | null
}
