import {
  snapshotSchema,
  handoffSchema,
} from '@/domain/models/RecruitmentAllocation'
import HttpClient from '@/infrastructure/http/HttpClient'

export interface ConfirmHandoffPayload {
  hr_id: string
  version: string
  reviewed: boolean
}

const operations = 'api/v1/process-intelligence/operations'
const handoff = (id: string) => `${operations}/${id}/handoff`

export const processIntelligenceApi = {
  getOperations: async (signal?: AbortSignal) => {
    const response = await HttpClient.getAxiosInstance().get<{ data: unknown }>(
      operations,
      { signal },
    )
    const result = snapshotSchema.safeParse(response.data.data)
    if (!result.success)
      throw new Error('Dữ liệu điều phối thiếu hoặc không hợp lệ.')
    return result.data
  },
  getHandoffPlan: async (sessionId: string, signal?: AbortSignal) => {
    const response = await HttpClient.getAxiosInstance().get<{ data: unknown }>(
      handoff(sessionId),
      { signal },
    )
    const result = handoffSchema.safeParse(response.data.data)
    if (!result.success || result.data.session.id !== sessionId)
      throw new Error('Dữ liệu bàn giao thiếu hoặc không khớp phiên.')
    return result.data
  },
  confirmHandoff: async (
    sessionId: string,
    payload: ConfirmHandoffPayload,
  ): Promise<void> => {
    await HttpClient.getAxiosInstance().post(handoff(sessionId), payload)
  },
}
