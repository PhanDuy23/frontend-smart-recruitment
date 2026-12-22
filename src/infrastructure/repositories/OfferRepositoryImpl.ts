import { type CVDetail } from '@/domain/models/CV'
import {
  type CreateOfferPayload,
  type OfferCandidateRow,
  type OfferListResponse,
  type OfferMetricsData,
  type OfferRecord,
  type OfferRecordStatus,
  type UpdateOfferPayload,
  type UpdateOfferStatusPayload,
  isCandidateInOfferPipeline,
} from '@/domain/models/Offer'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'

export interface ListOffersParams {
  session_id: string
  status?: OfferRecordStatus
  search?: string
  page?: number
  page_size?: number
}

type Envelope<T> = {
  success: boolean
  data: T
  pagination?: {
    total: number
    page: number
    page_size: number
    skip?: number
  }
}

export const OfferRepositoryImpl = () => {
  const client = HttpClient.getAxiosInstance()

  const listOffers = async (
    params: ListOffersParams,
    signal?: AbortSignal,
  ): Promise<OfferListResponse> => {
    const res = await client.get<Envelope<OfferRecord[]>>(
      Endpoints.Offers.ROOT,
      {
        params: {
          session_id: params.session_id,
          ...(params.status ? { status: params.status } : {}),
          ...(params.search?.trim() ? { search: params.search.trim() } : {}),
          page: params.page ?? 1,
          page_size: params.page_size ?? 100,
        },
        signal,
      },
    )
    const items = res.data?.data ?? []
    const pagination = res.data?.pagination
    return {
      items,
      total: pagination?.total ?? items.length,
      page: pagination?.page ?? params.page ?? 1,
      page_size: pagination?.page_size ?? params.page_size ?? 100,
    }
  }

  return {
    listOffers,

    getMetrics: async (
      sessionId: string,
      signal?: AbortSignal,
    ): Promise<OfferMetricsData> => {
      const res = await client.get<Envelope<OfferMetricsData>>(
        Endpoints.Offers.METRICS,
        {
          params: { session_id: sessionId },
          signal,
        },
      )
      return res.data.data
    },

    getOfferByCv: async (
      cvId: string,
      signal?: AbortSignal,
    ): Promise<OfferRecord | null> => {
      try {
        const res = await client.get<Envelope<OfferRecord>>(
          Endpoints.Offers.BY_CV(cvId),
          { signal },
        )
        return res.data?.data ?? null
      } catch (err: any) {
        if (err?.status === 404 || err?.response?.status === 404) {
          return null
        }
        throw err
      }
    },

    getOffer: async (
      offerId: string,
      signal?: AbortSignal,
    ): Promise<OfferRecord> => {
      const res = await client.get<Envelope<OfferRecord>>(
        Endpoints.Offers.DETAIL(offerId),
        { signal },
      )
      return res.data.data
    },

    createOffer: async (payload: CreateOfferPayload): Promise<OfferRecord> => {
      const res = await client.post<Envelope<OfferRecord>>(
        Endpoints.Offers.ROOT,
        payload,
      )
      return res.data.data
    },

    updateOffer: async (
      offerId: string,
      payload: UpdateOfferPayload,
    ): Promise<OfferRecord> => {
      const res = await client.put<Envelope<OfferRecord>>(
        Endpoints.Offers.DETAIL(offerId),
        payload,
      )
      return res.data.data
    },

    updateOfferStatus: async (
      offerId: string,
      payload: UpdateOfferStatusPayload,
    ): Promise<OfferRecord> => {
      const res = await client.patch<Envelope<OfferRecord>>(
        Endpoints.Offers.STATUS(offerId),
        payload,
      )
      return res.data.data
    },

    getOfferRowsBySession: async (
      sessionId: string,
      signal?: AbortSignal,
    ): Promise<OfferCandidateRow[]> => {
      const [offersRes, cvsRes] = await Promise.all([
        listOffers({ session_id: sessionId, page: 1, page_size: 100 }, signal).catch(
          () => ({ items: [], total: 0, page: 1, page_size: 100 }),
        ),
        client.post<Envelope<CVDetail[]>>(
          Endpoints.CV.FILTER,
          {
            recruitment_session_id: sessionId,
            page: 1,
            page_size: 100,
            expand: 'basic',
            cv: { statuses: ['INTERVIEW_PASSED', 'HIRED'] },
            sort: { field: 'created_at', order: 'desc' },
          },
          { signal },
        ),
      ])

      const offerByCvId = new Map<string, OfferRecord>()
      for (const offer of offersRes.items) {
        offerByCvId.set(offer.cv_id, offer)
      }

      const cvList = cvsRes.data?.data ?? []
      const rows: OfferCandidateRow[] = []

      for (const cv of cvList) {
        if (!cv.recruitment_session_id) {
          cv.recruitment_session_id = sessionId
        }
        const statusUpper = (cv.status || '').toUpperCase()
        const existingOffer = offerByCvId.get(cv.id) ?? null
        if (
          statusUpper !== 'ARCHIVED' &&
          (existingOffer !== null || isCandidateInOfferPipeline(cv))
        ) {
          rows.push({ cv, offer: existingOffer })
        }
      }

      return rows
    },

    getAllOfferRows: async (
      signal?: AbortSignal,
    ): Promise<OfferCandidateRow[]> => {
      const firstRes = await client.post<Envelope<CVDetail[]>>(
        Endpoints.CV.FILTER,
        {
          page: 1,
          page_size: 100,
          expand: 'basic',
          cv: { statuses: ['INTERVIEW_PASSED', 'HIRED'] },
          sort: { field: 'created_at', order: 'desc' },
        },
        { signal },
      )

      const cvList: CVDetail[] = [...(firstRes.data?.data ?? [])]
      const total = firstRes.data?.pagination?.total ?? cvList.length

      if (total > 100) {
        const totalPages = Math.min(Math.ceil(total / 100), 5)
        const extraPages = Array.from(
          { length: totalPages - 1 },
          (_, idx) => idx + 2,
        )
        const rest = await Promise.all(
          extraPages.map((p) =>
            client
              .post<Envelope<CVDetail[]>>(
                Endpoints.CV.FILTER,
                {
                  page: p,
                  page_size: 100,
                  expand: 'basic',
                  cv: { statuses: ['INTERVIEW_PASSED', 'HIRED'] },
                  sort: { field: 'created_at', order: 'desc' },
                },
                { signal },
              )
              .catch(() => null),
          ),
        )
        for (const res of rest) {
          for (const item of res?.data?.data ?? []) {
            cvList.push(item)
          }
        }
      }

      const uniqueSessionIds = Array.from(
        new Set(
          cvList
            .map((cv) => cv.recruitment_session_id)
            .filter((id): id is string => Boolean(id)),
        ),
      )

      const offerBatches = await Promise.all(
        uniqueSessionIds.map((sessionId) =>
          listOffers(
            { session_id: sessionId, page: 1, page_size: 100 },
            signal,
          ).catch(() => ({ items: [], total: 0, page: 1, page_size: 100 })),
        ),
      )

      const offerByCvId = new Map<string, OfferRecord>()
      for (const batch of offerBatches) {
        for (const offer of batch.items) {
          offerByCvId.set(offer.cv_id, offer)
        }
      }

      const rows: OfferCandidateRow[] = []
      const seenCvIds = new Set<string>()
      for (const cv of cvList) {
        if (seenCvIds.has(cv.id)) continue
        seenCvIds.add(cv.id)
        const statusUpper = (cv.status || '').toUpperCase()
        const existingOffer = offerByCvId.get(cv.id) ?? null
        if (
          statusUpper !== 'ARCHIVED' &&
          (existingOffer !== null || isCandidateInOfferPipeline(cv))
        ) {
          rows.push({ cv, offer: existingOffer })
        }
      }

      return rows
    },
  }
}
