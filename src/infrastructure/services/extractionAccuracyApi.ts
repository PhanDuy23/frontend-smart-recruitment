import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import type {
  CvAccuracyReport,
  SessionExtractionAccuracy,
} from '@/domain/models/ExtractionAccuracy'

export interface SessionExtractionAccuracyParams {
  recruitment_session_id: string
  months_tolerance?: number
}

export interface CvExtractionAccuracyParams {
  months_tolerance?: number
}

/** Dashboard phiên (~30 CV) — backend có thể chạy lâu. */
const SESSION_EXTRACTION_ACCURACY_TIMEOUT_MS = 200_000

export async function getSessionExtractionAccuracy(
  params: SessionExtractionAccuracyParams,
  signal?: AbortSignal,
): Promise<SessionExtractionAccuracy> {
  const res = await HttpClient.getAxiosInstance().get<{
    data: SessionExtractionAccuracy
  }>(Endpoints.CV.EXTRACTION_ACCURACY, {
    params,
    signal,
    timeout: SESSION_EXTRACTION_ACCURACY_TIMEOUT_MS,
  })
  return res.data.data
}

export async function getCvExtractionAccuracy(
  cvId: string,
  params: CvExtractionAccuracyParams = {},
  signal?: AbortSignal,
): Promise<CvAccuracyReport> {
  const res = await HttpClient.getAxiosInstance().get<{
    data: CvAccuracyReport
  }>(Endpoints.CV.EXTRACTION_ACCURACY_BY_CV(cvId), { params, signal })
  return res.data.data
}