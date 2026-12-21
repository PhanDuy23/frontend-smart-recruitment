// Nhãn hiển thị, preset trọng số chấm điểm, chuẩn hóa canonical skill và helper validate JD.
import type {
  EmploymentType,
  AnyJdStatus,
  LanguageMinLevel,
  LanguageRequirementType,
  ParseStatus,
  RequiredDegree,
  ScoringWeightsDTO,
  SkillProficiency,
  WorkMode,
} from '@/domain/models/JD'
import { formatExperienceYears } from '@/shared/experience'
import { normalizeNullableText } from '@/shared/helpers'

export const jdLabels: Record<AnyJdStatus, string> = {
  DRAFT: 'Bản nháp',
  PENDING_COMPLETION: 'Chờ hoàn thiện',
  COMPLETED: 'Đã hoàn thiện',
  APPROVED: 'Đã phê duyệt',
  REJECTED: 'Đã từ chối',
  REQUESTED_CHANGES: 'Yêu cầu chỉnh sửa',
  PENDING_HR: 'Chờ HR · luồng cũ',
  PENDING: 'Chờ duyệt · luồng cũ',
}

export const parseStatusLabels: Record<ParseStatus, string> = {
  PENDING: 'Chờ phân tích',
  PARSED: 'Đã phân tích AI',
  VERIFIED_BY_HR: 'HR đã xác nhận',
  FAILED: 'Phân tích lỗi',
}

export const jdFieldLabels: Record<string, string> = {
  benefits: 'Quyền lợi & đãi ngộ',
  employment_type: 'Loại hình công việc',
  work_mode: 'Hình thức làm việc',
  work_location: 'Địa điểm',
  contact_email: 'Email liên hệ',
  contact_phone: 'Số điện thoại',
  application_instructions: 'Hướng dẫn ứng tuyển',
}

export const employmentTypeLabels: Record<EmploymentType, string> = {
  FULL_TIME: 'Toàn thời gian',
  PART_TIME: 'Bán thời gian',
  INTERNSHIP: 'Thực tập',
  CONTRACT: 'Hợp đồng',
  FREELANCE: 'Cộng tác tự do',
}

export const workModeLabels: Record<WorkMode, string> = {
  ONSITE: 'Tại văn phòng (Onsite)',
  HYBRID: 'Kết hợp (Hybrid)',
  REMOTE: 'Từ xa (Remote)',
}

export const jdValueLabels: Record<string, string> = {
  FULL_TIME: 'Toàn thời gian',
  PART_TIME: 'Bán thời gian',
  INTERNSHIP: 'Thực tập',
  CONTRACT: 'Hợp đồng',
  FREELANCE: 'Cộng tác tự do',
  ONSITE: 'Tại văn phòng',
  HYBRID: 'Kết hợp',
  REMOTE: 'Từ xa',
}

export const proficiencyLabels: Record<SkillProficiency, string> = {
  basic: 'Cơ bản',
  working: 'Làm việc thực tế',
  strong: 'Thành thạo',
}

export const degreeLabels: Record<RequiredDegree, string> = {
  none: 'Không yêu cầu bằng cấp',
  college: 'Cao đẳng trở lên',
  bachelor: 'Đại học (Cử nhân / Kỹ sư)',
  master: 'Thạc sĩ',
  phd: 'Tiến sĩ',
}

export const languageRequirementTypeLabels: Record<
  LanguageRequirementType,
  string
> = {
  required: 'Bắt buộc',
  preferred_communication: 'Ưu tiên giao tiếp',
  preferred_reading: 'Ưu tiên đọc tài liệu',
  none: 'Không yêu cầu',
}

export const languageMinLevelLabels: Record<LanguageMinLevel, string> = {
  beginner: 'Sơ cấp (Beginner)',
  elementary: 'Cơ bản (Elementary)',
  intermediate: 'Trung cấp (Intermediate)',
  advanced: 'Nâng cao (Advanced)',
  fluent: 'Thành thạo (Fluent)',
  native: 'Bản ngữ (Native)',
}

export const COMMON_DOMAIN_SUGGESTIONS = [
  'Fintech',
  'SaaS',
  'E-commerce',
  'Healthcare',
  'EdTech',
  'Logistics',
  'PropTech',
  'Banking',
  'AI / Data',
  'Gaming',
] as const

export const TECHNICAL_FOCUS_GROUPS = [
  'Backend & Hệ thống',
  'Frontend & Mobile',
  'Data & AI',
  'Cloud, DevOps & Chất lượng',
] as const

export type TechnicalFocusGroup = (typeof TECHNICAL_FOCUS_GROUPS)[number]

export const TECHNICAL_FOCUS_OPTIONS: ReadonlyArray<{
  value: string
  label: string
  group: TechnicalFocusGroup
}> = [
  { value: 'api_design', label: 'API Design', group: 'Backend & Hệ thống' },
  { value: 'database_optimization', label: 'Tối ưu CSDL', group: 'Backend & Hệ thống' },
  { value: 'high_concurrency', label: 'Xử lý đồng thời cao', group: 'Backend & Hệ thống' },
  { value: 'microservices', label: 'Microservices', group: 'Backend & Hệ thống' },
  { value: 'distributed_systems', label: 'Hệ thống phân tán', group: 'Backend & Hệ thống' },
  { value: 'message_queue', label: 'Message Queue', group: 'Backend & Hệ thống' },
  { value: 'event_driven_architecture', label: 'Event-Driven', group: 'Backend & Hệ thống' },
  { value: 'real_time_processing', label: 'Xử lý thời gian thực', group: 'Backend & Hệ thống' },
  { value: 'background_jobs', label: 'Background Jobs', group: 'Backend & Hệ thống' },
  { value: 'system_design', label: 'Thiết kế hệ thống', group: 'Backend & Hệ thống' },
  { value: 'frontend', label: 'Frontend', group: 'Frontend & Mobile' },
  { value: 'frontend_performance', label: 'Hiệu năng Frontend', group: 'Frontend & Mobile' },
  { value: 'mobile', label: 'Mobile', group: 'Frontend & Mobile' },
  { value: 'data_pipeline', label: 'Data Pipeline', group: 'Data & AI' },
  { value: 'etl_pipeline', label: 'ETL Pipeline', group: 'Data & AI' },
  { value: 'data_engineering', label: 'Data Engineering', group: 'Data & AI' },
  { value: 'data_analysis', label: 'Phân tích dữ liệu', group: 'Data & AI' },
  { value: 'data_visualization', label: 'Trực quan hóa dữ liệu', group: 'Data & AI' },
  { value: 'ml_modeling', label: 'ML Modeling', group: 'Data & AI' },
  { value: 'cloud_infrastructure', label: 'Hạ tầng Cloud', group: 'Cloud, DevOps & Chất lượng' },
  { value: 'devops', label: 'DevOps', group: 'Cloud, DevOps & Chất lượng' },
  { value: 'ci_cd', label: 'CI/CD', group: 'Cloud, DevOps & Chất lượng' },
  { value: 'infrastructure_as_code', label: 'Infrastructure as Code', group: 'Cloud, DevOps & Chất lượng' },
  { value: 'security', label: 'Bảo mật (Security)', group: 'Cloud, DevOps & Chất lượng' },
  { value: 'testing', label: 'Kiểm thử (Testing)', group: 'Cloud, DevOps & Chất lượng' },
]

export const technicalFocusLabels: Record<string, string> = Object.fromEntries(
  TECHNICAL_FOCUS_OPTIONS.map((item) => [item.value, item.label]),
)

export const DEFAULT_SCORING_WEIGHTS: ScoringWeightsDTO = {
  tech_skills: 0.3,
  experience_depth: 0.35,
  domain_semantic: 0.15,
  education: 0.1,
  language_cert: 0.1,
}

export const SCORING_WEIGHT_FIELDS: ReadonlyArray<{
  key: keyof ScoringWeightsDTO
  label: string
  hint: string
}> = [
  {
    key: 'tech_skills',
    label: 'Kỹ năng chuyên môn',
    hint: 'Độ khớp must-have & nice-to-have skills',
  },
  {
    key: 'experience_depth',
    label: 'Độ sâu kinh nghiệm',
    hint: 'Số năm & mức độ dự án tương đồng',
  },
  {
    key: 'domain_semantic',
    label: 'Ngữ nghĩa & Lĩnh vực',
    hint: 'Độ tương đồng domain, technical focus & mô tả',
  },
  {
    key: 'education',
    label: 'Học vấn',
    hint: 'Bằng cấp & chuyên ngành phù hợp',
  },
  {
    key: 'language_cert',
    label: 'Ngoại ngữ & Chứng chỉ',
    hint: 'Yêu cầu ngoại ngữ và chứng chỉ chuyên môn',
  },
]

const CANONICAL_ALIASES: Record<string, string> = {
  'c#': 'csharp',
  'c++': 'cpp',
  '.net': 'dotnet',
  '.net core': 'dotnet',
  'asp.net': 'dotnet',
  'node.js': 'nodejs',
  'nodejs': 'nodejs',
  'vue.js': 'vuejs',
  'reactjs': 'react',
  'react.js': 'react',
  'next.js': 'nextjs',
  'ci/cd': 'cicd',
  'google cloud': 'gcp',
}

export function toCanonicalSkill(name: string): string {
  const trimmed = name.trim().toLowerCase()
  if (!trimmed) return ''
  if (CANONICAL_ALIASES[trimmed]) return CANONICAL_ALIASES[trimmed]
  const normalized = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100)
  return normalized || trimmed.slice(0, 100)
}

export function formatExperienceRange(
  minMonths: number | null | undefined,
  maxMonths: number | null | undefined,
  emptyFallback = 'Không giới hạn kinh nghiệm',
): string {
  const hasMin = minMonths != null && !Number.isNaN(minMonths)
  const hasMax = maxMonths != null && !Number.isNaN(maxMonths)
  if (!hasMin && !hasMax) return emptyFallback
  if (hasMin && hasMax) {
    if (minMonths === 0 && maxMonths === 0) return 'Không yêu cầu kinh nghiệm'
    if (minMonths === 0) return `Dưới ${formatExperienceYears(maxMonths)}`
    if (minMonths === maxMonths) return formatExperienceYears(minMonths)
    return `${formatExperienceYears(minMonths)} – ${formatExperienceYears(maxMonths)}`
  }
  if (hasMin) {
    return minMonths <= 0
      ? 'Không yêu cầu kinh nghiệm'
      : `Tối thiểu ${formatExperienceYears(minMonths)}`
  }
  return maxMonths! <= 0
    ? 'Không yêu cầu kinh nghiệm'
    : `Tối đa ${formatExperienceYears(maxMonths)}`
}

export function formatJdDate(value: string): string {
  return new Date(value).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

export interface JdCompletenessInput {
  role?: string | null
  level?: string | null
  description?: string | null
  mustHaveSkillsCount: number
  employmentType?: EmploymentType | string | null
  workMode?: WorkMode | string | null
  workLocation?: string | null
  benefits?: string | null
  contactEmail?: string | null
  applicationInstructions?: string | null
}

export function getMissingJdFieldsForApproval(
  input: JdCompletenessInput,
): string[] {
  const missing: string[] = []
  if (!input.role?.trim()) missing.push('Vị trí tuyển dụng')
  if (!input.level?.trim()) missing.push('Cấp bậc')
  if (!input.description?.trim()) missing.push('Mô tả công việc')
  if (input.mustHaveSkillsCount <= 0) missing.push('Kỹ năng bắt buộc')
  if (!input.employmentType) missing.push('Loại hình công việc')
  if (!input.workMode) missing.push('Hình thức làm việc')
  if (
    input.workMode &&
    input.workMode !== 'REMOTE' &&
    !normalizeNullableText(input.workLocation)
  ) {
    missing.push('Địa điểm làm việc')
  }
  if (!input.benefits?.trim()) missing.push('Quyền lợi & đãi ngộ')
  if (!input.contactEmail?.trim()) missing.push('Email liên hệ')
  if (!input.applicationInstructions?.trim()) {
    missing.push('Hướng dẫn ứng tuyển')
  }
  return missing
}

export function isValidContactEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

/**
 * Trả về bộ lớp Tailwind (nền / chữ / viền, kèm dark mode) cho badge cấp bậc JD.
 */
export function getJdLevelBadgeClass(level: string): string {
  if (/lead|manager|director|principal|staff|architect/i.test(level)) {
    return 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A] dark:bg-amber-950/45 dark:text-amber-300 dark:border-amber-800/60'
  }
  if (/senior/i.test(level)) {
    return 'bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE] dark:bg-violet-950/45 dark:text-violet-300 dark:border-violet-800/60'
  }
  if (/middle|\bmid\b/i.test(level)) {
    return 'bg-[#CCFBF1] text-[#0F766E] border-[#99F6E4] dark:bg-teal-950/45 dark:text-teal-300 dark:border-teal-800/60'
  }
  if (/junior/i.test(level)) {
    return 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD] dark:bg-sky-950/45 dark:text-sky-300 dark:border-sky-800/60'
  }
  return 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700'
}

export type ScoringWeightsPercent = Record<keyof ScoringWeightsDTO, number>

export const SCORING_WEIGHTS_PRESETS_PERCENT: Record<
  'INTERN' | 'FRESHER' | 'JUNIOR' | 'MIDDLE' | 'SENIOR' | 'LEAD',
  ScoringWeightsPercent
> = {
  INTERN: {
    tech_skills: 30,
    experience_depth: 15,
    domain_semantic: 10,
    education: 30,
    language_cert: 15,
  },
  FRESHER: {
    tech_skills: 35,
    experience_depth: 20,
    domain_semantic: 10,
    education: 25,
    language_cert: 10,
  },
  JUNIOR: {
    tech_skills: 35,
    experience_depth: 25,
    domain_semantic: 15,
    education: 15,
    language_cert: 10,
  },
  MIDDLE: {
    tech_skills: 35,
    experience_depth: 30,
    domain_semantic: 20,
    education: 10,
    language_cert: 5,
  },
  SENIOR: {
    tech_skills: 30,
    experience_depth: 35,
    domain_semantic: 25,
    education: 5,
    language_cert: 5,
  },
  LEAD: {
    tech_skills: 25,
    experience_depth: 40,
    domain_semantic: 25,
    education: 5,
    language_cert: 5,
  },
}

export function getScoringWeightsPresetPercent(
  level?: string | null,
): ScoringWeightsPercent {
  const norm = (level || '').trim().toUpperCase()
  if (norm === 'INTERN') return { ...SCORING_WEIGHTS_PRESETS_PERCENT.INTERN }
  if (norm === 'FRESHER') return { ...SCORING_WEIGHTS_PRESETS_PERCENT.FRESHER }
  if (norm === 'JUNIOR') return { ...SCORING_WEIGHTS_PRESETS_PERCENT.JUNIOR }
  if (norm === 'SENIOR') return { ...SCORING_WEIGHTS_PRESETS_PERCENT.SENIOR }
  if (/LEAD|MANAGER|DIRECTOR|PRINCIPAL|STAFF|ARCHITECT/.test(norm)) {
    return { ...SCORING_WEIGHTS_PRESETS_PERCENT.LEAD }
  }
  return { ...SCORING_WEIGHTS_PRESETS_PERCENT.MIDDLE }
}

export function scoringWeightsToPercent(
  weights?: Partial<ScoringWeightsDTO> | null,
): ScoringWeightsPercent {
  const clampPct = (val: unknown, fallbackFloat: number) => {
    const n = typeof val === 'number' && Number.isFinite(val) ? val : fallbackFloat
    return Math.min(100, Math.max(0, Math.round(n * 100)))
  }
  return {
    tech_skills: clampPct(weights?.tech_skills, DEFAULT_SCORING_WEIGHTS.tech_skills),
    experience_depth: clampPct(
      weights?.experience_depth,
      DEFAULT_SCORING_WEIGHTS.experience_depth,
    ),
    domain_semantic: clampPct(
      weights?.domain_semantic,
      DEFAULT_SCORING_WEIGHTS.domain_semantic,
    ),
    education: clampPct(weights?.education, DEFAULT_SCORING_WEIGHTS.education),
    language_cert: clampPct(
      weights?.language_cert,
      DEFAULT_SCORING_WEIGHTS.language_cert,
    ),
  }
}

export function scoringWeightsFromPercent(
  pct: ScoringWeightsPercent,
): ScoringWeightsDTO {
  const toDecimal = (val: number) =>
    Number((Math.min(100, Math.max(0, val)) / 100).toFixed(2))
  return {
    tech_skills: toDecimal(pct.tech_skills),
    experience_depth: toDecimal(pct.experience_depth),
    domain_semantic: toDecimal(pct.domain_semantic),
    education: toDecimal(pct.education),
    language_cert: toDecimal(pct.language_cert),
  }
}

export function sumScoringWeightsPercent(pct: ScoringWeightsPercent): number {
  return (
    (pct.tech_skills || 0) +
    (pct.experience_depth || 0) +
    (pct.domain_semantic || 0) +
    (pct.education || 0) +
    (pct.language_cert || 0)
  )
}
