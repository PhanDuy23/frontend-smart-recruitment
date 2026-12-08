import type {
  EmploymentType,
  HmJdStatus,
  LanguageMinLevel,
  LanguageRequirementType,
  ParseStatus,
  RequiredDegree,
  ScoringWeightsDTO,
  SkillProficiency,
  WorkMode,
} from '@/domain/models/HmJd'
import { formatExperienceYears } from '@/shared/experience'

export const jdLabels: Record<HmJdStatus, string> = {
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

export const TECHNICAL_FOCUS_OPTIONS: ReadonlyArray<{
  value: string
  label: string
}> = [
  { value: 'api_design', label: 'API Design' },
  { value: 'database_optimization', label: 'Tối ưu CSDL' },
  { value: 'high_concurrency', label: 'Xử lý đồng thời cao' },
  { value: 'microservices', label: 'Microservices' },
  { value: 'distributed_systems', label: 'Hệ thống phân tán' },
  { value: 'message_queue', label: 'Message Queue' },
  { value: 'event_driven_architecture', label: 'Event-Driven' },
  { value: 'real_time_processing', label: 'Xử lý thời gian thực' },
  { value: 'data_pipeline', label: 'Data Pipeline' },
  { value: 'etl_pipeline', label: 'ETL Pipeline' },
  { value: 'data_engineering', label: 'Data Engineering' },
  { value: 'data_analysis', label: 'Phân tích dữ liệu' },
  { value: 'data_visualization', label: 'Trực quan hóa dữ liệu' },
  { value: 'ml_modeling', label: 'ML Modeling' },
  { value: 'cloud_infrastructure', label: 'Hạ tầng Cloud' },
  { value: 'devops', label: 'DevOps' },
  { value: 'ci_cd', label: 'CI/CD' },
  { value: 'infrastructure_as_code', label: 'Infrastructure as Code' },
  { value: 'security', label: 'Bảo mật (Security)' },
  { value: 'frontend', label: 'Frontend' },
  { value: 'frontend_performance', label: 'Hiệu năng Frontend' },
  { value: 'mobile', label: 'Mobile' },
  { value: 'system_design', label: 'Thiết kế hệ thống' },
  { value: 'testing', label: 'Kiểm thử (Testing)' },
  { value: 'background_jobs', label: 'Background Jobs' },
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
