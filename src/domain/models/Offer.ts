import { type CVDetail } from './CV'

export type OfferStatus =
  | 'ALL'
  | 'PENDING_OFFER'
  | 'OFFER_SET'
  | 'OFFER_SENT'
  | 'ACCEPTED'
  | 'REJECTED'

export interface OfferDetails {
  salary: string
  startDate: string
  deadline: string
  note: string
  status: 'PENDING_OFFER' | 'OFFER_SET' | 'OFFER_SENT' | 'ACCEPTED' | 'REJECTED'
}

export interface SetOfferPayload {
  salary: string
  startDate: string
  deadline: string
  note: string
  status?: OfferDetails['status']
}

export interface OfferMetricsData {
  total: number
  pending: number
  set: number
  sent: number
  accepted: number
  rejected: number
}

export function parseOfferDetails(cvNote?: string | null): OfferDetails {
  const note = cvNote || ''
  const salaryMatch = note.match(/Lương:\s*([^|]+)/i)
  const startDateMatch = note.match(/Ngày bắt đầu:\s*([^|]+)/i)
  const deadlineMatch = note.match(/Hạn phản hồi:\s*([^|]+)/i)
  const offerStatusMatch = note.match(/Trạng thái offer:\s*([^|]+)/i)
  const customNoteMatch = note.match(/Ghi chú:\s*([^|]+)/i)

  let status: OfferDetails['status'] = 'PENDING_OFFER'

  if (offerStatusMatch) {
    const rawSt = offerStatusMatch[1].trim().toUpperCase()
    if (rawSt === 'OFFER_SENT') status = 'OFFER_SENT'
    else if (rawSt === 'ACCEPTED') status = 'ACCEPTED'
    else if (rawSt === 'REJECTED') status = 'REJECTED'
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
  const s = (cv.status || '').toLowerCase()
  const hasOffer = (cv.note || '').includes('[OFFER]')
  return s === 'interview_passed' || hasOffer
}
