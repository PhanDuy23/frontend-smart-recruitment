// Hàm tiện ích, nhãn hiển thị và cấu hình mặc định cho module CV.
import {
  type CVFilterRequest,
  type CvProcessingStatus,
  type CvSortField,
  type CvStatus,
  type DecimalValue,
  type Gender,
  type JdCvMatchAggregate,
  type ScorePenaltyDetail,
  type SortOrder,
} from '@/domain/models/CV'

// ── Labels ───────────────────────────────────────────────────────────────────
export const STATUS_LABELS: Record<CvStatus, string> = {
  DRAFT: 'Đang xử lý',
  ACTIVE: 'Đang xử lý',
  ARCHIVED: 'Lưu trữ',
  CV_PASSED: 'Đạt vòng CV',
  CV_FAILED: 'Không đạt CV',
  INTERVIEW_PASSED: 'Đạt phỏng vấn',
  INTERVIEW_FAILED: 'Không đạt phỏng vấn',
  HIRED: 'Đã tuyển',
}

export const FILTERABLE_CV_STATUSES: readonly CvStatus[] = [
  'ACTIVE',
  'CV_PASSED',
  'CV_FAILED',
  'INTERVIEW_PASSED',
  'INTERVIEW_FAILED',
  'HIRED',
]

/** CV statuses where interview note / evaluation is relevant in the UI. */
export const CV_INTERVIEW_EVALUATION_STATUSES: readonly CvStatus[] = [
  'CV_PASSED',
  'INTERVIEW_PASSED',
  'INTERVIEW_FAILED',
  'HIRED',
]

export function shouldShowCvInterviewEvaluation(
  status?: string | null,
): boolean {
  const normalized = (status || 'ACTIVE').toUpperCase() as CvStatus
  return CV_INTERVIEW_EVALUATION_STATUSES.includes(normalized)
}

export const PROCESSING_STATUS_LABELS: Record<CvProcessingStatus, string> = {
  pending: 'Chờ xử lý',
  processing: 'Đang xử lý',
  completed: 'Hoàn tất',
  failed: 'Thất bại',
  review_required: 'Cần kiểm tra',
}

export function isCvProcessingFailed(cv: {
  processing_status?: string | null
  primary_file?: { processing_status?: string | null } | null
  files?: { processing_status?: string | null }[] | null
}): boolean {
  const normalized = (status?: string | null) =>
    (status || '').trim().toLowerCase()
  if (normalized(cv.processing_status) === 'failed') return true
  if (normalized(cv.primary_file?.processing_status) === 'failed') return true
  return (
    cv.files?.some((f) => normalized(f.processing_status) === 'failed') ??
    false
  )
}

export function getCvProcessingErrorReason(cv: {
  error_reason?: string | null
  primary_file?: { error_reason?: string | null } | null
  files?: { processing_status?: string | null; error_reason?: string | null }[] | null
}): string | null {
  const pick = (value?: string | null) => value?.trim() || null
  const fromCv = pick(cv.error_reason)
  if (fromCv) return fromCv
  const fromPrimary = pick(cv.primary_file?.error_reason)
  if (fromPrimary) return fromPrimary
  for (const file of cv.files ?? []) {
    if ((file.processing_status || '').toLowerCase() === 'failed') {
      const fromFile = pick(file.error_reason)
      if (fromFile) return fromFile
    }
  }
  return null
}

export const GENDER_LABELS: Record<Gender, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
}

export const SORT_FIELD_LABELS: Record<CvSortField, string> = {
  created_at: 'Ngày tạo',
  updated_at: 'Ngày cập nhật',
  total_months_of_experience: 'Số năm kinh nghiệm',
  candidate_full_name: 'Tên ứng viên',
  jd_cv_similarity: 'Độ khớp JD (AI Matching)',
  final_score: 'Điểm đánh giá',
}

export const JD_MATCH_AGGREGATE_LABELS: Record<JdCvMatchAggregate, string> = {
  mean: 'Trung bình',
  sum: 'Tổng điểm',
}

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: 'Toàn thời gian',
  part_time: 'Bán thời gian',
  contract: 'Hợp đồng',
  internship: 'Thực tập',
  freelance: 'Cộng tác tự do',
}

export const CREDIBILITY_TIER_LABELS: Record<string, string> = {
  industry_recognized: 'Chứng chỉ chuyên ngành uy tín',
  course_completion: 'Hoàn thành khóa học',
  other: 'Chứng chỉ khác',
}

export const PROFICIENCY_LABELS: Record<string, string> = {
  beginner: 'Mới bắt đầu',
  elementary: 'Sơ cấp',
  intermediate: 'Trung cấp',
  advanced: 'Nâng cao',
  fluent: 'Thành thạo',
  native: 'Bản ngữ',
}

export const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  ACTIVE: {
    badge:
      'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
    dot: 'bg-emerald-500',
  },
  DRAFT: {
    badge:
      'bg-stone-100 dark:bg-slate-800 text-stone-600 dark:text-slate-300 border-stone-200 dark:border-[#2E3C54]',
    dot: 'bg-stone-400',
  },
  ARCHIVED: {
    badge:
      'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
    dot: 'bg-amber-500',
  },
  CV_PASSED: {
    badge:
      'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
    dot: 'bg-emerald-500',
  },
  CV_FAILED: {
    badge:
      'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/60',
    dot: 'bg-rose-500',
  },
  INTERVIEW_PASSED: {
    badge:
      'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200/70 dark:border-teal-800/60',
    dot: 'bg-teal-500',
  },
  INTERVIEW_FAILED: {
    badge:
      'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/60',
    dot: 'bg-rose-500',
  },
  HIRED: {
    badge:
      'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60',
    dot: 'bg-sky-500',
  },
}

export const STATUS_CHART_COLORS: Record<CvStatus, string> = {
  ACTIVE: '#F59E0B',
  DRAFT: '#F59E0B',
  CV_PASSED: '#14B8A6',
  CV_FAILED: '#EF4444',
  INTERVIEW_PASSED: '#22C55E',
  INTERVIEW_FAILED: '#F43F5E',
  HIRED: '#2563EB',
  ARCHIVED: '#94A3B8',
}

export function expandSelectedStatuses(
  statuses: readonly CvStatus[],
): CvStatus[] {
  if (statuses.length === 0) return []
  const result: CvStatus[] = []
  const seen = new Set<CvStatus>()
  const push = (status: CvStatus) => {
    if (!seen.has(status)) {
      seen.add(status)
      result.push(status)
    }
  }
  for (const status of statuses) {
    if (status === 'ACTIVE') {
      push('ACTIVE')
      push('DRAFT')
    } else {
      push(status)
    }
  }
  return result
}

export const PROCESSING_STYLES: Record<string, string> = {
  pending:
    'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60',
  processing:
    'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border-violet-200/70 dark:border-violet-800/60',
  completed:
    'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
  failed:
    'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/60',
  review_required:
    'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700 font-medium',
}

export const labelOf = (map: Record<string, string>, key?: string | null) => {
  if (!key) return ''
  return map[key] ?? map[key.toLowerCase()] ?? map[key.toUpperCase()] ?? key
}

export const formatMonthsDuration = (months?: number | null): string | null => {
  if (months === null || months === undefined || !Number.isFinite(months) || months <= 0) {
    return null
  }
  const rounded = Math.round(months)
  if (rounded < 12) return `${rounded} tháng`
  const years = Math.floor(rounded / 12)
  const rem = rounded % 12
  return rem === 0 ? `${years} năm` : `${years} năm ${rem} tháng`
}

/** Compact total experience for dense tables (session CV list). */
export function formatCvTotalExperienceCompact(cv: {
  total_months_of_experience?: number | null
  total_years_of_experience?: DecimalValue | null
}): string | null {
  const months = cv.total_months_of_experience
  if (months != null && Number.isFinite(months) && months > 0) {
    if (months < 12) return `${Math.round(months)} tháng`
    const years = months / 12
    const rounded =
      years >= 10 || Number.isInteger(years)
        ? String(Math.round(years))
        : years.toFixed(1)
    return `${rounded} năm`
  }
  return formatYears(cv.total_years_of_experience)
}

// ── Formatters ───────────────────────────────────────────────────────────────
export const toNumber = (v: DecimalValue | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export const formatYears = (v: DecimalValue | null | undefined) => {
  const n = toNumber(v)
  if (n === null) return null
  return `${Number.isInteger(n) ? n : n.toFixed(1)} năm`
}

const CV_DISPLAY_TIME_ZONE = 'Asia/Ho_Chi_Minh'

/** Parses API ISO strings; naive timestamps (no Z/offset) are treated as UTC. */
const parseApiDate = (iso?: string | null): Date | null => {
  if (!iso) return null
  const trimmed = iso.trim()
  if (!trimmed) return null
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)
  const isDateTimeWithoutTz =
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(trimmed) && !hasTz
  const normalized = isDateTimeWithoutTz
    ? `${trimmed.replace(' ', 'T')}Z`
    : trimmed
  const d = new Date(normalized)
  return Number.isNaN(d.getTime()) ? null : d
}

export const formatDate = (iso?: string | null) => {
  const d = parseApiDate(iso)
  if (!d) return null
  return d.toLocaleDateString('vi-VN', { timeZone: CV_DISPLAY_TIME_ZONE })
}

export const formatMonth = (iso?: string | null) => {
  const d = parseApiDate(iso)
  if (!d) return null
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export const formatDateTime = (iso?: string | null) => {
  const d = parseApiDate(iso)
  if (!d) return null
  return d.toLocaleString('vi-VN', {
    timeZone: CV_DISPLAY_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

/** Formats ISO string into YYYY-MM-DDTHH:mm for <input type="datetime-local" /> */
export const toDatetimeLocalValue = (iso?: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Converts YYYY-MM-DDTHH:mm back to ISO 8601 string or null */
export const fromDatetimeLocalValue = (localStr?: string | null): string | null => {
  if (!localStr || !localStr.trim()) return null
  const d = new Date(localStr)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export const formatFileSize = (bytes?: number | null) => {
  if (!bytes) return null
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * Resolve CV position title without duplicating the candidate's full name
 * (e.g., seeded/uploaded CVs whose `cv.title` equals `candidate.full_name`).
 */
export const resolveCvPositionLabel = (
  cvTitle?: string | null,
  candidateName?: string | null,
  sessionRole?: string | null,
): string | null => {
  const title = cvTitle?.trim() || ''
  const name = candidateName?.trim() || ''
  if (title && (!name || title.toLowerCase() !== name.toLowerCase())) {
    return title
  }
  const role = sessionRole?.trim() || ''
  return role || null
}

const penaltyAmount = (value?: number | null) => {
  const n = Number(value ?? 0)
  return Number.isFinite(n) ? n : 0
}

/** Sum of numeric fields in `score.penalty`. */
export function getScorePenaltyTotal(
  penalty?: ScorePenaltyDetail | null,
): number {
  if (!penalty) return 0
  return (
    penaltyAmount(penalty.missing_must_have_penalty) +
    penaltyAmount(penalty.exp_range_penalty) +
    penaltyAmount(penalty.hard_constraint_penalty) +
    penaltyAmount(penalty.job_hopping_penalty) +
    penaltyAmount(penalty.employment_gap_penalty) +
    penaltyAmount(penalty.keyword_stuffing_penalty)
  )
}

export function hasScorePenaltyDetail(
  penalty?: ScorePenaltyDetail | null,
): boolean {
  return getScorePenaltyTotal(penalty) > 0.0001
}

/**
 * Penalty / tech labels like `or:Backend Stack` = missing an entire OR skill group,
 * not each language in the group.
 */
export function formatScoringSkillRef(label: string): string {
  const trimmed = label.trim()
  if (!trimmed) return trimmed
  if (trimmed.toLowerCase().startsWith('or:')) {
    const name = trimmed.slice(3).trim() || trimmed
    return `Nhóm OR «${name}» (thiếu cả nhóm — cần đạt ít nhất một nhánh)`
  }
  return trimmed
}

export function formatScoringSkillRefList(labels: string[]): string {
  return labels.map(formatScoringSkillRef).join(', ')
}

/** Humanize `or:…` tokens inside free-text scoring reasons. */
export function formatScoringReasonText(text: string): string {
  return text.replace(
    /\bor:([^\s,;]+)/gi,
    (_, name: string) => `nhóm OR «${name.trim()}»`,
  )
}

const SCORING_REASON_SECTION_SPLIT =
  /\.\s+(?=(?:Chỉ khai báo|Thiếu hoàn toàn|Kỹ năng ưu tiên|Kỹ năng bắt buộc|Đã đạt|Chưa chứng minh))/u

/** One backend paragraph → separate UI lines (skills proof, penalty narrative, …). */
export function splitScoringReasonSentences(text: string): string[] {
  const humanized = formatScoringReasonText(text.trim())
  if (!humanized) return []

  const bySection = humanized
    .split(SCORING_REASON_SECTION_SPLIT)
    .map((s) => s.trim())
    .filter(Boolean)

  if (bySection.length > 1) {
    return bySection.map((sentence) =>
      sentence.endsWith('.') ? sentence : `${sentence}.`,
    )
  }

  const byPeriod = humanized
    .split(/\.\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  if (byPeriod.length <= 1) return [humanized]

  return byPeriod.map((sentence, index) => {
    const isLast = index === byPeriod.length - 1
    if (isLast && !humanized.endsWith('.')) return sentence
    return sentence.endsWith('.') ? sentence : `${sentence}.`
  })
}

/** List/badge score: `score.final_score` (sau penalty), fallback top-level `final_score`. */
export const getDisplayCvScore = (
  cv?: {
    score?: { final_score?: number | null } | null
    final_score?: number | null
  } | null,
): number | null => {
  const raw = cv?.score?.final_score ?? cv?.final_score
  if (raw === null || raw === undefined) return null
  const num = Number(raw)
  return Number.isFinite(num) ? num : null
}

// ── Filter form state ────────────────────────────────────────────────────────
export interface SkillFilterDraft {
  name: string
  minYears: string
}

export interface CVFilterFormState {
  search: string
  statuses: CvStatus[]
  processingStatus: '' | CvProcessingStatus
  sortField: CvSortField
  sortOrder: SortOrder
  jdCvMatchAggregate: JdCvMatchAggregate
  // cv
  title: string
  cvLevelName: string
  minTotalYears: string
  maxTotalYears: string
  createdFrom: string
  createdTo: string
  updatedFrom: string
  updatedTo: string
  // candidate
  address: string
  gender: '' | Gender
  // nested
  skills: SkillFilterDraft[]
  companies: string[]
  institutions: string[]
  projects: string[]
  certificates: string[]
  languages: string[]
}

export const DEFAULT_FILTER_STATE: CVFilterFormState = {
  search: '',
  statuses: ['ACTIVE'],
  processingStatus: '',
  sortField: 'final_score',
  sortOrder: 'desc',
  jdCvMatchAggregate: 'mean',
  title: '',
  cvLevelName: '',
  minTotalYears: '',
  maxTotalYears: '',
  createdFrom: '',
  createdTo: '',
  updatedFrom: '',
  updatedTo: '',
  address: '',
  gender: '',
  skills: [],
  companies: [],
  institutions: [],
  projects: [],
  certificates: [],
  languages: [],
}

/** Defaults when filtering CVs inside a recruitment session (score-first ranking). */
export const SESSION_CV_DEFAULT_FILTER_STATE: CVFilterFormState = {
  ...DEFAULT_FILTER_STATE,
  sortField: 'final_score',
  sortOrder: 'desc',
}

const str = (v: string) => v.trim() || undefined
const num = (v: string) => {
  if (!v.trim()) return undefined
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}
/** yyyy-mm-dd (local) → unix seconds at start / end of day */
const dayToUnix = (v: string, endOfDay = false) => {
  if (!v) return undefined
  const d = new Date(`${v}T${endOfDay ? '23:59:59.999' : '00:00:00'}`)
  return Number.isNaN(d.getTime()) ? undefined : d.getTime() / 1000
}
const list = (arr: string[]) => {
  const cleaned = arr.map((s) => s.trim()).filter(Boolean)
  return cleaned.length ? cleaned : undefined
}
const compact = <T extends object>(obj: T): T | undefined =>
  Object.values(obj).some((v) => v !== undefined) ? obj : undefined

export const buildFilterRequest = (
  f: CVFilterFormState,
  page: number,
  pageSize: number,
  recruitmentSessionId?: string,
): CVFilterRequest => {
  const toMonths = (v: string) => {
    const n = num(v)
    return n !== undefined ? Math.round(n * 12) : undefined
  }

  const skills = f.skills
    .filter((s) => s.name.trim())
    .map((s) => ({
      name: s.name.trim(),
      min_months: toMonths(s.minYears),
    }))
  const companies = list(f.companies)
  const institutions = list(f.institutions)
  const projects = list(f.projects)
  const certificates = list(f.certificates)
  const languages = list(f.languages)

  const normalizedSortField: CvSortField =
    (f.sortField as string) === 'total_years_of_experience'
      ? 'total_months_of_experience'
      : f.sortField

  const expandedStatuses = expandSelectedStatuses(f.statuses)

  return {
    recruitment_session_id: recruitmentSessionId,
    jd_cv_match_aggregate:
      normalizedSortField === 'jd_cv_similarity'
        ? f.jdCvMatchAggregate
        : undefined,
    page,
    page_size: pageSize,
    expand: 'basic',
    sort: { field: normalizedSortField, order: f.sortOrder },
    search: str(f.search),
    cv: compact({
      title: str(f.title),
      statuses: expandedStatuses.length ? expandedStatuses : undefined,
      processing_status: f.processingStatus || undefined,
      cv_level_name: str(f.cvLevelName),
      min_total_months: toMonths(f.minTotalYears),
      max_total_months: toMonths(f.maxTotalYears),
      created_from: dayToUnix(f.createdFrom),
      created_to: dayToUnix(f.createdTo, true),
      updated_from: dayToUnix(f.updatedFrom),
      updated_to: dayToUnix(f.updatedTo, true),
    }),
    candidate: compact({
      address: str(f.address),
      gender: f.gender || undefined,
    }),
    skills: skills.length ? { items: skills } : undefined,
    work_experience: companies ? { companies } : undefined,
    education: institutions ? { institutions } : undefined,
    project: projects ? { names: projects } : undefined,
    certificate: certificates ? { names: certificates } : undefined,
    language: languages ? { language: languages, languages } : undefined,
  }
}

/** Number of "advanced" filters currently applied (excludes search/sort/quick selects). */
export const countAdvancedFilters = (f: CVFilterFormState) =>
  [
    f.title,
    f.cvLevelName,
    f.minTotalYears || f.maxTotalYears,
    f.createdFrom || f.createdTo,
    f.updatedFrom || f.updatedTo,
    f.address,
    f.gender,
  ].filter(Boolean).length +
  f.skills.filter((s) => s.name.trim()).length +
  f.companies.length +
  f.institutions.length +
  f.projects.length +
  f.certificates.length +
  f.languages.length

/** Resolves a CV file's path into a browser-viewable URL (never leaks raw private S3 URLs). */
export const resolveCvFileUrl = (
  filePath: string | null | undefined,
  cvId?: string | null,
): string => {
  if (cvId) {
    const baseUrl = (
      (import.meta.env.VITE_APP_API_URL as string | undefined) ||
      (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
      ''
    ).replace(/\/+$/, '')
    const path = `/api/v1/cvs/${encodeURIComponent(cvId)}/file`
    return baseUrl ? `${baseUrl}${path}` : path
  }
  if (!filePath) return ''
  if (
    filePath.startsWith('http://') ||
    filePath.startsWith('https://') ||
    filePath.startsWith('blob:')
  ) {
    if (filePath.includes('.s3.') && filePath.includes('amazonaws.com')) {
      return ''
    }
    return filePath
  }
  if (filePath.startsWith('s3://')) {
    return ''
  }
  const cleanPath = filePath.replace(/\\/g, '/').replace(/^\/+/, '')
  return `/${cleanPath}`
}
