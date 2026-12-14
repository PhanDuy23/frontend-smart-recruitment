import { type CVRepository } from '@/application/repositories/CVRepository'
import {
  type Candidate,
  type CVDetail,
  type CVFilterRequest,
  type CVFilterResponse,
  type CvInterviewScheduleResult,
  type CvNoteResult,
  type CvStatus,
  type CvStatusResult,
  type ExtractionStatusResult,
  type PartialUpdateCandidatePayload,
  type PartialUpdateCvPayload,
} from '@/domain/models/CV'
import { usePostQueryApi } from '@/infrastructure/hooks/useApi'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import { type QueryOptions } from '@/shared/types/react-query'

type Envelope<T> = { success: boolean; data: T }

export const CVRepositoryImpl = (): CVRepository => {
  const client = HttpClient.getAxiosInstance()

  return {
    filter: (
      body: CVFilterRequest,
      options?: QueryOptions<CVFilterResponse<CVDetail>>,
    ) => {
      return usePostQueryApi<CVFilterResponse<CVDetail>, CVFilterRequest>({
        endpoint: Endpoints.CV.FILTER,
        body,
        options,
      })
    },

    getCvDetail: async (id: string): Promise<CVDetail> => {
      const res = await client.get<Envelope<CVDetail>>(
        Endpoints.CV.GET_BY_ID(id),
      )
      return res.data.data
    },

    updateCv: async (id: string, body: PartialUpdateCvPayload): Promise<CVDetail> => {
      const res = await client.patch<Envelope<CVDetail>>(
        Endpoints.CV.UPDATE(id),
        body,
      )
      return res.data.data
    },

    updateCvNote: async (id: string, note: string | null): Promise<CvNoteResult> => {
      const res = await client.patch<Envelope<CvNoteResult>>(
        Endpoints.CV.UPDATE_NOTE(id),
        { note },
      )
      return res.data.data
    },

    updateCvStatus: async (
      id: string,
      status: CvStatus,
    ): Promise<CvStatusResult> => {
      const res = await client.patch<Envelope<CvStatusResult>>(
        Endpoints.CV.UPDATE_STATUS(id),
        { status },
      )
      return res.data.data
    },

    updateInterviewSchedule: async (
      id: string,
      schedule: string | null,
      options?: {
        interview_mode?: string | null
        interview_location?: string | null
      },
    ): Promise<CvInterviewScheduleResult> => {
      const payload: Record<string, string | null> = {
        interview_schedule: schedule,
      }
      if (options && 'interview_mode' in options) {
        payload.interview_mode = options.interview_mode ?? null
      }
      if (options && 'interview_location' in options) {
        payload.interview_location = options.interview_location ?? null
      }
      const res = await client.patch<Envelope<CvInterviewScheduleResult>>(
        Endpoints.CV.UPDATE_INTERVIEW_SCHEDULE(id),
        payload,
      )
      return res.data.data
    },

    downloadCvFile: async (id: string): Promise<Blob> => {
      const res = await client.get(Endpoints.CV.DOWNLOAD_FILE(id), {
        responseType: 'blob',
      })
      return res.data as Blob
    },

    getCvFileDownloadUrl: (id: string): string => {
      const baseUrl = (
        (import.meta.env.VITE_API_BASE_URL as string | undefined) || ''
      ).replace(/\/+$/, '')
      const endpoint = Endpoints.CV.DOWNLOAD_FILE(id).replace(/^\/+/, '')
      return baseUrl ? `${baseUrl}/${endpoint}` : `/${endpoint}`
    },

    updateCandidate: async (
      id: string,
      body: PartialUpdateCandidatePayload,
    ): Promise<Candidate> => {
      const res = await client.patch<Envelope<Candidate>>(
        Endpoints.Candidates.UPDATE(id),
        body,
      )
      return res.data.data
    },

    getExtractionStatus: async (
      fileId: string,
    ): Promise<ExtractionStatusResult> => {
      const res = await client.get<Envelope<ExtractionStatusResult>>(
        Endpoints.CV.EXTRACTION_STATUS(fileId),
      )
      return res.data.data
    },

    confirmExtraction: async (
      fileId: string,
      text: string,
    ): Promise<ExtractionStatusResult> => {
      const res = await client.post<Envelope<ExtractionStatusResult>>(
        Endpoints.CV.EXTRACTION_CONFIRM(fileId),
        { text },
      )
      return res.data.data
    },
  }
}

