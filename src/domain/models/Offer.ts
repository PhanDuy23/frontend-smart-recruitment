import { type CVDetail } from './CV'

export type OfferRecordStatus =
  | 'PENDING_OFFER'
  | 'OFFER_SET'
  | 'OFFER_SENT'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'

export type OfferStatus = 'ALL' | OfferRecordStatus

export interface OfferCandidateSummary {
  id: string
  full_name: string
  email: string | null
  phone_number: string | null
}

/** Real backend Offer DTO returned by `/api/v1/offers` */
export interface OfferRecord {
  id: string
  cv_id: string
  candidate_id: string
  recruitment_session_id: string
  status: OfferRecordStatus
  salary_amount: string | null
  salary_numeric: number | string | null
  salary_currency: string
  start_date: string | null
  deadline: string | null
  work_location: string | null
  contract_type: string | null
  probation_period: string | null
  note: string | null
  rejection_reason: string | null
  created_at: string
  updated_at: string
  candidate: OfferCandidateSummary | null
}

export interface OfferCandidateRow {
  cv: CVDetail
  offer: OfferRecord | null
}

export interface CreateOfferPayload {
  cv_id: string
  salary_amount?: string | null
  salary_numeric?: number | null
  salary_currency?: string | null
  start_date?: string | null
  deadline?: string | null
  work_location?: string | null
  contract_type?: string | null
  probation_period?: string | null
  note?: string | null
}

export interface UpdateOfferPayload {
  salary_amount?: string | null
  salary_numeric?: number | null
  salary_currency?: string | null
  start_date?: string | null
  deadline?: string | null
  work_location?: string | null
  contract_type?: string | null
  probation_period?: string | null
  note?: string | null
}

export interface UpdateOfferStatusPayload {
  status: OfferRecordStatus
  rejection_reason?: string | null
}

export interface OfferMetricsData {
  session_id?: string
  total: number
  pending: number
  set: number
  sent: number
  accepted: number
  rejected: number
  cancelled: number
}

export interface OfferListResponse {
  items: OfferRecord[]
  total: number
  page: number
  page_size: number
}

export function isOfferTerminal(status?: OfferRecordStatus | null): boolean {
  return status === 'ACCEPTED' || status === 'REJECTED' || status === 'CANCELLED'
}

export function extractSalaryNumeric(salaryText?: string | null): number | null {
  if (!salaryText) return null
  const digits = salaryText.replace(/[^\d]/g, '')
  if (!digits) return null
  const num = Number(digits)
  return Number.isFinite(num) && num >= 0 ? num : null
}

// ── Legacy helpers retained for backward compatibility ───────────────────────
export interface OfferDetails {
  salary: string
  startDate: string
  deadline: string
  note: string
  status: OfferRecordStatus
}

export interface SetOfferPayload {
  salary: string
  startDate: string
  deadline: string
  note: string
  status?: OfferRecordStatus
}

export function parseOfferDetails(cvNote?: string | null): OfferDetails {
  const note = cvNote || ''
  const salaryMatch = note.match(/Lương:\s*([^|]+)/i)
  const startDateMatch = note.match(/Ngày bắt đầu:\s*([^|]+)/i)
  const deadlineMatch = note.match(/Hạn phản hồi:\s*([^|]+)/i)
  const offerStatusMatch = note.match(/Trạng thái offer:\s*([^|]+)/i)
  const customNoteMatch = note.match(/Ghi chú:\s*([^|]+)/i)

  let status: OfferRecordStatus = 'PENDING_OFFER'

  if (offerStatusMatch) {
    const rawSt = offerStatusMatch[1].trim().toUpperCase()
    if (rawSt === 'OFFER_SENT') status = 'OFFER_SENT'
    else if (rawSt === 'ACCEPTED') status = 'ACCEPTED'
    else if (rawSt === 'REJECTED') status = 'REJECTED'
    else if (rawSt === 'CANCELLED') status = 'CANCELLED'
    else if (rawSt === 'OFFER_SET') status = 'OFFER_SET'
  } else if (salaryMatch || startDateMatch) {
    status = 'OFFER_SET'
  }

  return {
    salary: salaryMatch ? salaryMatch[1].trim() : '',
    startDate: startDateMatch ? startDateMatch[1].trim() : '',
    deadline: deadlineMatch ? deadlineMatch[1].trim() : '',
    note: customNoteMatch ? customNoteMatch[1].trim() : '',
    status,
  }
}

export function serializeOfferDetails(details: Partial<OfferDetails>): string {
  const parts = ['[OFFER]']
  if (details.salary) parts.push(`Lương: ${details.salary}`)
  if (details.startDate) parts.push(`Ngày bắt đầu: ${details.startDate}`)
  if (details.deadline) parts.push(`Hạn phản hồi: ${details.deadline}`)
  if (details.status) parts.push(`Trạng thái offer: ${details.status}`)
  if (details.note) parts.push(`Ghi chú: ${details.note}`)
  return parts.join(' | ')
}

export function isCandidateInOfferPipeline(cv: CVDetail): boolean {
  const s = (cv.status || '').toUpperCase()
  const hasLegacyOffer = (cv.note || '').includes('[OFFER]')
  return s === 'INTERVIEW_PASSED' || s === 'HIRED' || hasLegacyOffer
}
