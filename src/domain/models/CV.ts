/**
 * CV domain models — mirror the backend DTOs returned by `POST /api/v1/cvs/filter`.
 *
 * Backend (FastAPI / Pydantic v2) returns snake_case keys, ISO-8601 datetimes
 * and serializes `Decimal` fields as strings, hence `DecimalValue`.
 */

export type DecimalValue = number | string

// ── Enums (backend: modules/cv/domain/enums.py) ──────────────────────────────
export const CV_STATUSES = [
  'DRAFT',
  'ACTIVE',
  'ARCHIVED',
  'CV_PASSED',
  'CV_FAILED',
  'INTERVIEW_PASSED',
  'INTERVIEW_FAILED',
  'HIRED',
] as const
export type CvStatus = (typeof CV_STATUSES)[number]

export const CV_PROCESSING_STATUSES = [
  'pending',
  'processing',
  'completed',
  'failed',
  'review_required',
] as const
export type CvProcessingStatus = (typeof CV_PROCESSING_STATUSES)[number]

export const GENDERS = ['male', 'female', 'other'] as const
export type Gender = (typeof GENDERS)[number]

export const CV_SORT_FIELDS = [
  'created_at',
  'updated_at',
  'total_months_of_experience',
  'candidate_full_name',
  'jd_cv_similarity',
] as const
export type CvSortField = (typeof CV_SORT_FIELDS)[number]

export type SortOrder = 'asc' | 'desc'
export type CvListExpand = 'summary' | 'full'

// ── Base ─────────────────────────────────────────────────────────────────────
interface Entity {
  id: string
  created_at: string
  updated_at: string
}

export interface JdCvMatch {
  jd_id: string
  recruitment_session_id: string
  aggregate: 'mean' | 'sum'
  pair_count: number
  score: number | null
}

// ── Nested DTOs ──────────────────────────────────────────────────────────────
export interface Candidate extends Entity {
  full_name: string
  email: string | null
  phone_number: string | null
  address: string | null
  date_of_birth: string | null
  gender: string | null
  linked_in_url: string | null
  github_url: string | null
  portfolio_url: string | null
}

export interface CvLevel extends Entity {
  name: string
  description: string | null
  order: number
}

export interface CvFile extends Entity {
  cv_id: string
  file_name: string
  file_path: string
  file_type: string
  file_size: number
  processing_status: string
  is_primary: boolean
  extracted_text?: string | null
  extraction_report?: Record<string, any> | null
}

export interface DepthEvaluation {
  technical_complexity_score: number
  impact_score: number
  ownership_level: string
  evidence_quote: string
}

export interface ExperienceStats {
  total_formal_exp_months: number
  total_internship_months: number
  avg_tenure_months: number
  domains: string[]
  technical_focus: string[]
}

export interface ProvenSkill {
  canonical: string
  total_months_used: number
  work_exp_count: number
  project_count: number
}

export interface RedFlags {
  job_hopping_detected: boolean
  employment_gaps_months: number
  keyword_stuffing_ratio: number
}

export interface WorkExperience extends Entity {
  company_name: string | null
  position: string | null
  employment_type: string | null
  location: string | null
  start_date: string | null
  end_date: string | null
  is_current: boolean
  description: string | null
  responsibilities: string | null
  achievements: string | null
  duration_months?: number | null
  skills_canonical?: string[]
  domains?: string[]
  technical_focus?: string[]
  depth_evaluation?: DepthEvaluation | null
}

export interface Education extends Entity {
  institution: string | null
  degree: string | null
  field_of_study: string | null
  start_date: string | null
  end_date: string | null
  gpa: DecimalValue | null
  description: string | null
  is_tech_major?: boolean
  gpa_scale?: number | null
}

export interface Project extends Entity {
  name: string | null
  description: string | null
  role: string | null
  start_date: string | null
  end_date: string | null
  team_size: number | null
  responsibilities: string | null
  achievements: string | null
  project_url: string | null
  github_url: string | null
  duration_months?: number | null
  has_public_repo?: boolean
  skills_canonical?: string[]
  domains?: string[]
  technical_focus?: string[]
  depth_evaluation?: DepthEvaluation | null
}

export interface Certificate extends Entity {
  name: string | null
  issuing_organization: string | null
  issue_date: string | null
  expiration_date: string | null
  credential_id: string | null
  credential_url: string | null
  description: string | null
  credibility_tier?:
    | 'industry_recognized'
    | 'course_completion'
    | 'other'
    | string
    | null
}

export interface SkillDetail {
  cv_skill_id: string
  skill_id: string
  skill_type: 'TECHNICAL' | 'SOFT' | string
  name: string
  description: string | null
  months_of_experience?: number | null
  years_of_experience?: DecimalValue | null
  canonical?: string | null
}

export interface LanguageDetail {
  cv_language_id: string
  language_id: string
  name: string
  code: string | null
  proficiency: string | null
  certificate: string | null
}

// ── Root DTOs ────────────────────────────────────────────────────────────────
interface CvBase extends Entity {
  title: string
  summary: string | null
  note?: string | null
  interview_schedule?: string | null
  total_months_of_experience?: number | null
  total_years_of_experience?: DecimalValue | null
  processing_status: string
  status: string
  candidate: Candidate
  recruitment_session_id?: string | null
  jd_match?: JdCvMatch | null
  cv_level: CvLevel | null
}

/** `expand: "full"` */
export interface CVDetail extends CvBase {
  files: CvFile[]
  work_experiences: WorkExperience[]
  educations: Education[]
  projects: Project[]
  certificates: Certificate[]
  skills: SkillDetail[]
  languages: LanguageDetail[]
  experience_stats?: ExperienceStats | null
  proven_skills?: ProvenSkill[]
  red_flags?: RedFlags | null
}

export interface Pagination {
  total: number
  page: number
  page_size: number
  skip: number
}

export interface CVFilterResponse<T = CVDetail> {
  success: boolean
  data: T[]
  pagination: Pagination
}

// ── Request body (backend: ListCvsFilterRequestDTO) ──────────────────────────
export interface CvFilterSection {
  title?: string
  status?: CvStatus
  processing_status?: CvProcessingStatus
  cv_level_name?: string
  min_total_months?: number
  max_total_months?: number
  min_total_years?: number
  max_total_years?: number
  /** Unix timestamp (seconds) */
  created_from?: number
  created_to?: number
  updated_from?: number
  updated_to?: number
}

export interface CandidateFilterSection {
  address?: string
  gender?: Gender
}

export interface SkillFilterItem {
  name: string
  min_months?: number
  min_years?: number
}

export interface CVFilterRequest {
  recruitment_session_id?: string
  jd_cv_match_aggregate?: 'mean' | 'sum'
  page?: number
  page_size?: number
  expand?: CvListExpand
  sort?: { field: CvSortField; order: SortOrder }
  search?: string
  cv?: CvFilterSection
  candidate?: CandidateFilterSection
  skills?: { items: SkillFilterItem[] }
  work_experience?: { companies: string[] }
  education?: { institutions: string[] }
  project?: { names: string[] }
  certificate?: { names: string[] }
  language?: { language?: string[]; languages?: string[] }
}

// ── Update Payloads (PATCH) ──────────────────────────────────────────────────
export interface PartialUpdateCandidatePayload {
  full_name?: string
  email?: string | null
  phone_number?: string | null
  address?: string | null
  date_of_birth?: string | null
  gender?: Gender | null
  linked_in_url?: string | null
  github_url?: string | null
  portfolio_url?: string | null
}

export interface SkillPatchItem {
  cv_skill_id?: string | null
  skill_id?: string | null
  skill_type: 'TECHNICAL' | 'SOFT'
  name: string
  description?: string | null
  months_of_experience?: number | null
}

export interface LanguagePatchItem {
  cv_language_id?: string | null
  language_id?: string | null
  name: string
  code?: string | null
  proficiency?: string | null
  certificate?: string | null
}

export interface PartialUpdateCvPayload {
  title?: string
  summary?: string | null
  note?: string | null
  total_months_of_experience?: number | null
  cv_level_id?: string | null
  candidate?: PartialUpdateCandidatePayload | null
  skills?: SkillPatchItem[] | null
  languages?: LanguagePatchItem[] | null
}

export interface CvNoteResult {
  id: string
  note: string | null
  updated_at: string
}

export interface ExtractionStatusResult {
  cv_file_id: string
  cv_id: string
  processing_status: string
  stage?: string | null
  needs_review: boolean
  extracted_text?: string | null
  report: Record<string, any>
}

export interface CvStatusResult {
  id: string
  status: CvStatus
  updated_at: string
}

export interface CvInterviewScheduleResult {
  id: string
  interview_schedule: string | null
  updated_at: string
}


