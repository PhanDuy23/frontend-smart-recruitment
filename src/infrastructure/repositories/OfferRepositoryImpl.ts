import { type OfferRepository } from '@/application/repositories/OfferRepository'
import { type CVDetail } from '@/domain/models/CV'
import {
  type OfferDetails,
  type SetOfferPayload,
  isCandidateInOfferPipeline,
  parseOfferDetails,
  serializeOfferDetails,
} from '@/domain/models/Offer'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'

type Envelope<T> = { success: boolean; data: T }

export const OfferRepositoryImpl = (): OfferRepository => {
  const client = HttpClient.getAxiosInstance()

  return {
    getOfferCandidatesBySession: async (
      sessionId: string,
      signal?: AbortSignal,
    ): Promise<CVDetail[]> => {
      const res = await client.post<Envelope<CVDetail[]>>(
        Endpoints.CV.FILTER,
        {
          recruitment_session_id: sessionId,
          page: 1,
          page_size: 100,
          expand: 'full',
          sort: { field: 'created_at', order: 'desc' },
        },
        { signal },
      )

      const list = res.data?.data || []
      const candidates: CVDetail[] = []
      for (const c of list) {
        if (!c.recruitment_session_id) {
          c.recruitment_session_id = sessionId
        }
        if ((c.status as string) !== 'archived' && isCandidateInOfferPipeline(c)) {
          candidates.push(c)
        }
      }
      return candidates
    },

    saveOfferDetails: async (
      cvId: string,
      payload: SetOfferPayload,
      _currentNote?: string | null,
    ): Promise<string> => {
      const serialized = serializeOfferDetails({
        salary: payload.salary.trim(),
        startDate: payload.startDate.trim(),
        deadline: payload.deadline.trim(),
        status: payload.status || 'OFFER_SET',
        note: payload.note.trim(),
      })

      await client.patch(Endpoints.CV.UPDATE_NOTE(cvId), {
        note: serialized,
      })

      return serialized
    },

    updateOfferStatus: async (
      cvId: string,
      status: OfferDetails['status'],
      currentNote?: string | null,
    ): Promise<string> => {
      const details = parseOfferDetails(currentNote)
      details.status = status
      const serialized = serializeOfferDetails(details)

      await client.patch(Endpoints.CV.UPDATE_NOTE(cvId), {
        note: serialized,
      })

      return serialized
    },
  }
}

export const offerRepository = OfferRepositoryImpl()
