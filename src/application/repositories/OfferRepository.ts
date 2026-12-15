import {
  type CreateOfferPayload,
  type OfferCandidateRow,
  type OfferListResponse,
  type OfferMetricsData,
  type OfferRecord,
  type OfferRecordStatus,
  type UpdateOfferPayload,
  type UpdateOfferStatusPayload,
} from '@/domain/models/Offer'

export interface ListOffersParams {
  session_id: string
  status?: OfferRecordStatus
  search?: string
  page?: number
  page_size?: number
}

export interface OfferRepository {
  /** GET /api/v1/offers */
  listOffers: (
    params: ListOffersParams,
    signal?: AbortSignal,
  ) => Promise<OfferListResponse>

  /** GET /api/v1/offers/metrics */
  getMetrics: (
    sessionId: string,
    signal?: AbortSignal,
  ) => Promise<OfferMetricsData>

  /** GET /api/v1/offers/by-cv/{cv_id} */
  getOfferByCv: (
    cvId: string,
    signal?: AbortSignal,
  ) => Promise<OfferRecord | null>

  /** GET /api/v1/offers/{offer_id} */
  getOffer: (offerId: string, signal?: AbortSignal) => Promise<OfferRecord>

  /** POST /api/v1/offers */
  createOffer: (payload: CreateOfferPayload) => Promise<OfferRecord>

  /** PUT /api/v1/offers/{offer_id} */
  updateOffer: (
    offerId: string,
    payload: UpdateOfferPayload,
  ) => Promise<OfferRecord>

  /** PATCH /api/v1/offers/{offer_id}/status */
  updateOfferStatus: (
    offerId: string,
    payload: UpdateOfferStatusPayload,
  ) => Promise<OfferRecord>

  /**
   * Combined view for a recruitment session: loads real offers from `/api/v1/offers`
   * and joins them with candidates in the Offer stage (`INTERVIEW_PASSED`, `HIRED`, or having an offer).
   */
  getOfferRowsBySession: (
    sessionId: string,
    signal?: AbortSignal,
  ) => Promise<OfferCandidateRow[]>

  /**
   * Combined view across all accessible sessions: 1 single filtered CV query
   * followed by offer lookups only for sessions that actually have Offer candidates.
   */
  getAllOfferRows: (signal?: AbortSignal) => Promise<OfferCandidateRow[]>
}
