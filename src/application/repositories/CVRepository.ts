import {
  type CVDetail,
  type CVFilterRequest,
  type CVFilterResponse,
} from '@/domain/models/CV'
import { type usePostQueryApi } from '@/infrastructure/hooks/useApi'
import { type QueryOptions } from '@shared/types/react-query'

export interface CVRepository {
  /** POST /api/v1/cvs/filter */
  filter: (
    body: CVFilterRequest,
    options?: QueryOptions<CVFilterResponse<CVDetail>>,
  ) => ReturnType<typeof usePostQueryApi<CVFilterResponse<CVDetail>>>
}
