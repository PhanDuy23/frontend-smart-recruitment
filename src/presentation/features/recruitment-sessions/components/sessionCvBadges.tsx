// Các hàm render badge trạng thái và điểm số cho dòng CV trong phiên.
import {
  type CvProcessingStatus,
  type CvStatus,
} from '@/domain/models/CV'
import {
  labelOf,
  PROCESSING_STATUS_LABELS,
  STATUS_LABELS,
} from '@/presentation/features/cv/cvHelpers'

const SESSION_CV_PROC_CLASS: Record<string, string> = {
  pending: 'rs-session-cv-proc--pending',
  processing: 'rs-session-cv-proc--processing',
  completed: 'rs-session-cv-proc--completed',
  failed: 'rs-session-cv-proc--failed',
  review_required: 'rs-session-cv-proc--review',
}

export const PIPELINE_TONE: Partial<Record<CvStatus, string>> = {
  DRAFT: 'rs-session-cv-pipeline--draft',
  ACTIVE: 'rs-session-cv-pipeline--active',
  ARCHIVED: 'rs-session-cv-pipeline--archived',
  CV_PASSED: 'rs-session-cv-pipeline--passed',
  CV_FAILED: 'rs-session-cv-pipeline--failed',
  INTERVIEW_PASSED: 'rs-session-cv-pipeline--passed',
  INTERVIEW_FAILED: 'rs-session-cv-pipeline--failed',
  HIRED: 'rs-session-cv-pipeline--hired',
}

export function renderCvProcessingStatusBadge(
  processingStatus?: string | null,
  options?: { inline?: boolean; title?: string | null },
) {
  const normalized = (processingStatus || 'pending').toLowerCase()
  const label =
    labelOf(PROCESSING_STATUS_LABELS, normalized as CvProcessingStatus) ||
    processingStatus ||
    'Chờ xử lý'
  const tone =
    SESSION_CV_PROC_CLASS[normalized] ?? SESSION_CV_PROC_CLASS.pending
  const inlineClass = options?.inline ? ' rs-session-cv-proc--inline' : ''
  const tooltip =
    options?.title?.trim() ||
    `Trạng thái xử lý CV: ${label}`
  return (
    <span
      className={`rs-session-cv-proc ${tone}${inlineClass}`}
      title={tooltip}
    >
      <span className="rs-session-cv-proc-dot" aria-hidden />
      {label}
    </span>
  )
}

export function getPipelineToneClass(status?: string | null): string {
  const normalized = (status || 'ACTIVE').toUpperCase() as CvStatus
  return PIPELINE_TONE[normalized] ?? 'rs-session-cv-pipeline--active'
}

export function renderCvPipelineStatusBadge(status?: string | null) {
  const normalized = (status || 'ACTIVE').toUpperCase() as CvStatus
  const label = STATUS_LABELS[normalized] || normalized
  const tone = getPipelineToneClass(normalized)
  return (
    <span className={`rs-session-cv-pipeline ${tone}`} title="Trạng thái tuyển dụng">
      {label}
    </span>
  )
}