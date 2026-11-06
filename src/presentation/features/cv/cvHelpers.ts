import {
  type CVFilterRequest,
  type CvProcessingStatus,
  type CvSortField,
  type CvStatus,
  type DecimalValue,
  type Gender,
  type SortOrder,
} from '@/domain/models/CV'

// ── Labels ───────────────────────────────────────────────────────────────────
export const STATUS_LABELS: Record<CvStatus, string> = {
  draft: 'Bản nháp',
  active: 'Hoạt động',
  archived: 'Lưu trữ',
}

export const PROCESSING_STATUS_LABELS: Record<CvProcessingStatus, string> = {
  pending: 'Chờ xử lý',
  processing: 'Đang xử lý',
  completed: 'Hoàn tất',
  failed: 'Thất bại',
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
}

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: 'Toàn thời gian',
  part_time: 'Bán thời gian',
  contract: 'Hợp đồng',
  internship: 'Thực tập',
  freelance: 'Freelance',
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
  active: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    dot: 'bg-emerald-500',
  },
  draft: {
    badge: 'bg-stone-100 text-stone-600 border-stone-200',
    dot: 'bg-stone-400',
  },
  archived: {
    badge: 'bg-amber-50 text-amber-700 border-amber-200/70',
    dot: 'bg-amber-500',
  },
}

export const PROCESSING_STYLES: Record<string, string> = {
  pending: 'bg-sky-50 text-sky-700 border-sky-200/70',
  processing: 'bg-violet-50 text-violet-700 border-violet-200/70',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  failed: 'bg-rose-50 text-rose-700 border-rose-200/70',
}

export const labelOf = (map: Record<string, string>, key?: string | null) =>
  key ? (map[key] ?? key) : ''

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

export const formatDate = (iso?: string | null) => {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('vi-VN')
}

export const formatMonth = (iso?: string | null) => {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export const formatDateTime = (iso?: string | null) => {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleString('vi-VN')
}

export const formatMoney = (
  v: DecimalValue | null | undefined,
  currency?: string | null,
) => {
  const n = toNumber(v)
  if (n === null) return null
  return `${n.toLocaleString('vi-VN')} ${currency || ''}`.trim()
}

export const formatFileSize = (bytes?: number | null) => {
  if (!bytes) return null
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export const getInitials = (name?: string | null) =>
  (name || '')
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || 'CV'

// ── Filter form state ────────────────────────────────────────────────────────
export interface SkillFilterDraft {
  name: string
  minYears: string
}

export interface CVFilterFormState {
  search: string
  status: '' | CvStatus
  processingStatus: '' | CvProcessingStatus
  sortField: CvSortField
  sortOrder: SortOrder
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
  status: '',
  processingStatus: '',
  sortField: 'created_at',
  sortOrder: 'desc',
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

  return {
    page,
    page_size: pageSize,
    expand: 'full',
    sort: { field: normalizedSortField, order: f.sortOrder },
    search: str(f.search),
    cv: compact({
      title: str(f.title),
      status: f.status || undefined,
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

/** Resolves a CV file's path into a browser-viewable URL (normalizing Windows backslashes). */
export const resolveCvFileUrl = (
  filePath: string | null | undefined,
): string => {
  if (!filePath) return ''
  if (
    filePath.startsWith('http://') ||
    filePath.startsWith('https://') ||
    filePath.startsWith('blob:')
  ) {
    return filePath
  }
  const cleanPath = filePath.replace(/\\/g, '/').replace(/^\/+/, '')
  return `/${cleanPath}`
}
