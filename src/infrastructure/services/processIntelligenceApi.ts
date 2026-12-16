import HttpClient from '@/infrastructure/http/HttpClient'

export interface ConfirmHandoffPayload {
  hr_id: string
  version: string
  reviewed: boolean
}

const operations = 'api/v1/process-intelligence/operations'
const handoff = (id: string) => `${operations}/${id}/handoff`

export const processIntelligenceApi = {
  getOperations: async <T>(signal?: AbortSignal): Promise<T> => {
    const response = await HttpClient.getAxiosInstance().get<{ data: T }>(
      operations,
      { signal },
    )
    return response.data.data
  },
  getHandoffPlan: async <T>(
    sessionId: string,
    signal?: AbortSignal,
  ): Promise<T> => {
    const response = await HttpClient.getAxiosInstance().get<{ data: T }>(
      handoff(sessionId),
      { signal },
    )
    return response.data.data
  },
  confirmHandoff: async (
    sessionId: string,
    payload: ConfirmHandoffPayload,
  ): Promise<void> => {
    await HttpClient.getAxiosInstance().post(handoff(sessionId), payload)
  },
}
