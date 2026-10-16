import { type CVRepository } from '@/application/repositories/CVRepository'
import {
  type CVDetail,
  type CVFilterRequest,
  type CVFilterResponse,
} from '@/domain/models/CV'
import { usePostQueryApi } from '@/infrastructure/hooks/useApi'
import { Endpoints } from '@/shared/endpoints'
import { type QueryOptions } from '@/shared/types/react-query'

export const CVRepositoryImpl = (): CVRepository => ({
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
})
