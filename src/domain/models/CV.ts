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

export const SKILL_TYPES = [
  'frontend',
  'backend',
  'database',
  'devops',
  'data',
  'mobile',
  'testing',
  'soft',
  'other',
] as const
export type SkillType = (typeof SKILL_TYPES)[number]

export const SKILL_TYPE_LABELS: Record<SkillType, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
  database: 'Database',
  devops: 'DevOps',
  data: 'Data / AI',
  mobile: 'Mobile',
  testing: 'Testing / QA',
  soft: 'Kỹ năng mềm',
  other: 'Khác',
}

export function isSoftSkillType(skillType?: string | null): boolean {
  return (skillType || '').trim().toLowerCase() === 'soft'
}

export function getCvLevelLabel(
  cv?: { level?: string | null; cv_level?: { name?: string | null } | null } | null,
): string | null {
  const direct = cv?.level?.trim()
  if (direct) return direct
  const legacy = cv?.cv_level?.name?.trim()
  return legacy || null
}

export const CV_SORT_FIELDS = [
  'created_at',
  'updated_at',
  'total_months_of_experience',
  'candidate_full_name',
  'jd_cv_similarity',
  'final_score',
] as const
export type CvSortField = (typeof CV_SORT_FIELDS)[number]

export type SortOrder = 'asc' | 'desc'
export type CvListExpand = 'basic' | 'summary' | 'full'

// ── Base ─────────────────────────────────────────────────────────────────────
interface Entity {
  id: string
  created_at: string
  updated_at: string
}

export type JdCvMatchAggregate = 'mean' | 'sum'

export type JdCvMatchPairKey =
  | 'description_profile'
  | 'skills_skills'
  | 'requirements_experience'
  | 'requirements_project'

export interface JdCvMatchPair {
  pair: JdCvMatchPairKey
  similarity: number | null
  included_in_aggregate: boolean
  jd_content: string | null
  cv_content: string | null
  cv_chunk_index?: number | null
  cv_source_id?: string | null
}

export interface JdCvMatch {
  jd_id: string
  recruitment_session_id: string
  aggregate: JdCvMatchAggregate
  pair_count: number
  score: number | null
  pairs?: JdCvMatchPair[]
}

// ── CV Scoring Breakdown (backend: modules/scoring/domain/models.py) ─────────
export interface ScoringReasons {
  tech: string
  exp: string
  domain: string
  edu: string
  lang_cert: string
  penalty: string
}

export interface ComponentScores {
  tech_skills: number
  experience_depth: number
  domain_semantic: number
  education: number
  language_cert: number
}

export interface ScoreWeightsUsed {
  tech_skills: number
  experience_depth: number
  domain_semantic: number
  education: number
  language_cert: number
}

export interface ScorePenaltyDetail {
  missing_must_have_skills: string[]
  missing_must_have_penalty: number
  exp_range_shortage_months: number
  exp_range_penalty: number
  hard_constraint_violations: string[]
  hard_constraint_penalty: number
  job_hopping_penalty: number
  employment_gap_penalty: number
  keyword_stuffing_penalty: number
}

export interface ScoreBreakdown {
  cv_id: string
  jd_id: string
  final_score: number
  weighted_sum: number
  disqualified: boolean
  disqualification_reasons: string[]
  has_unevaluated_items: boolean
  unevaluated_item_titles: string[]
  component_scores: ComponentScores
  weights_used: ScoreWeightsUsed
  penalty: ScorePenaltyDetail
  reasons: ScoringReasons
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
  error_reason?: string | null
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
  skill_type: SkillType | Uppercase<SkillType> | 'TECHNICAL' | 'SOFT' | string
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

export interface SkillPreview {
  name: string
  skill_type: string
  months_of_experience?: number | null
}

export interface CvListCounts {
  files: number
  work_experiences: number
  educations: number
  projects: number
  certificates: number
  skills: number
  languages: number
}

// ── Root DTOs ────────────────────────────────────────────────────────────────
interface CvBase extends Entity {
  title: string
  summary: string | null
  note?: string | null
  interview_schedule?: string | null
  interview_mode?: string | null
  interview_location?: string | null
  total_months_of_experience?: number | null
  total_years_of_experience?: DecimalValue | null
  processing_status: string
  error_reason?: string | null
  status: string
  /** LLM-extracted seniority string: Intern | Fresher | Junior | Middle | Senior | Lead | Principal */
  level?: string | null
  candidate: Candidate
  recruitment_session_id?: string | null
  jd_match?: JdCvMatch | null
  final_score?: number | null
  cv_level: CvLevel | null
  primary_file?: CvFile | null
  skills_preview?: SkillPreview[]
  counts?: CvListCounts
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
  score?: ScoreBreakdown | null
  _hydratedFull?: boolean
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
  ids?: string[]
  title?: string
  status?: CvStatus
  statuses?: CvStatus[]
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
  interview_mode?: string | null
  interview_location?: string | null
  updated_at: string
}


