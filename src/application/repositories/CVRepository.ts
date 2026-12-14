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
import { type usePostQueryApi } from '@/infrastructure/hooks/useApi'
import { type QueryOptions } from '@shared/types/react-query'

export interface CVRepository {
  /** POST /api/v1/cvs/filter */
  filter: (
    body: CVFilterRequest,
    options?: QueryOptions<CVFilterResponse<CVDetail>>,
  ) => ReturnType<typeof usePostQueryApi<CVFilterResponse<CVDetail>>>

  /** GET /api/v1/cvs/{id} */
  getCvDetail: (id: string) => Promise<CVDetail>

  /** PATCH /api/v1/cvs/{id} */
  updateCv: (id: string, body: PartialUpdateCvPayload) => Promise<CVDetail>

  /** PATCH /api/v1/cvs/{id}/note */
  updateCvNote: (id: string, note: string | null) => Promise<CvNoteResult>

  /** PATCH /api/v1/cvs/{id}/status */
  updateCvStatus: (id: string, status: CvStatus) => Promise<CvStatusResult>

  /** PATCH /api/v1/cvs/{id}/interview-schedule */
  updateInterviewSchedule: (
    id: string,
    schedule: string | null,
    options?: {
      interview_mode?: string | null
      interview_location?: string | null
    },
  ) => Promise<CvInterviewScheduleResult>

  /** GET /api/v1/cvs/{id}/file */
  downloadCvFile: (id: string) => Promise<Blob>

  /** GET /api/v1/cvs/{id}/file URL helper */
  getCvFileDownloadUrl: (id: string) => string

  /** PATCH /api/v1/candidates/{id} */
  updateCandidate: (
    id: string,
    body: PartialUpdateCandidatePayload,
  ) => Promise<Candidate>

  /** GET /api/v1/cvs/files/{fileId}/extraction */
  getExtractionStatus: (fileId: string) => Promise<ExtractionStatusResult>

  /** POST /api/v1/cvs/files/{fileId}/extraction/confirm */
  confirmExtraction: (
    fileId: string,
    text: string,
  ) => Promise<ExtractionStatusResult>
}
