import type { AxiosProgressEvent } from 'axios'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import type { CVDetail, CVFilterResponse } from '@/domain/models/CV'

export interface CvUploadOptions {
  recruitmentSessionId?: string
  onUploadProgress?: (event: AxiosProgressEvent) => void
}

export const cvApi = {
  /** Queries a single CV page via POST `/api/v1/cvs/filter`. */
  filter: async (
    payload: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<CVFilterResponse<CVDetail>> => {
    const res = await HttpClient.getAxiosInstance().post<
      CVFilterResponse<CVDetail>
    >(Endpoints.CV.FILTER, payload, { signal })
    return res.data
  },

  /** Fetches page 1 and loads remaining pages up to `maxPages` in parallel. */
  filterAllPages: async (
    basePayload: Record<string, unknown>,
    signal?: AbortSignal,
    maxPages = 5,
  ): Promise<CVDetail[]> => {
    const firstRes = await cvApi.filter({ ...basePayload, page: 1 }, signal)
    const loaded: CVDetail[] = [...(firstRes?.data || [])]
    const total = firstRes?.pagination?.total ?? loaded.length
    const pageSize = Number(basePayload.page_size) || 100

    if (total > pageSize) {
      const totalPages = Math.min(Math.ceil(total / pageSize), maxPages)
      const extraPages = Array.from(
        { length: totalPages - 1 },
        (_, idx) => idx + 2,
      )
      const responses = await Promise.all(
        extraPages.map((page) => cvApi.filter({ ...basePayload, page }, signal)),
      )
      for (const response of responses) {
        loaded.push(...(response?.data || []))
      }
    }

    return loaded
  },

  /** Uploads a CV file with optional recruitment session binding and progress callback. */
  upload: async (
    file: File,
    options?: CvUploadOptions,
  ): Promise<unknown> => {
    const formData = new FormData()
    formData.append('file', file)
    if (options?.recruitmentSessionId) {
      formData.append('recruitment_session_id', options.recruitmentSessionId)
    }
    const res = await HttpClient.getAxiosInstance().post(
      Endpoints.CV.UPLOAD,
      formData,
      {
        onUploadProgress: options?.onUploadProgress,
      },
    )
    return res.data
  },
}
