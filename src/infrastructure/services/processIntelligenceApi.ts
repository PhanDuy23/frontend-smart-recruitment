import HttpClient from '@/infrastructure/http/HttpClient'

export interface ConfirmHandoffPayload {
  hr_id: string
  version: string
  reviewed: boolean
}

export const processIntelligenceApi = {
  /** Fetches the HR Manager recruitment operations snapshot. */
  getOperations: async <T>(signal?: AbortSignal): Promise<T> => {
    const response = await HttpClient.getAxiosInstance().get<{ data: T }>(
      'api/v1/process-intelligence/operations',
      { signal },
    )
    return response.data.data
  },

  /** Fetches secondary process bottleneck/alert signals for operations view. */
  getOperationsSignals: async <T>(signal?: AbortSignal): Promise<T> => {
    const response = await HttpClient.getAxiosInstance().get<{ data: T }>(
      'api/v1/process-intelligence/operations/signals',
      { signal },
    )
    return response.data.data
  },

  /** Fetches the session handoff candidates & plan options. */
  getHandoffPlan: async <T>(
    sessionId: string,
    signal?: AbortSignal,
  ): Promise<T> => {
    const response = await HttpClient.getAxiosInstance().get<{ data: T }>(
      `api/v1/process-intelligence/operations/${sessionId}/handoff`,
      { signal },
    )
    return response.data.data
  },

  /** Confirms a session handoff to the target HR user. */
  confirmHandoff: async (
    sessionId: string,
    payload: ConfirmHandoffPayload,
  ): Promise<unknown> => {
    const response = await HttpClient.getAxiosInstance().post(
      `api/v1/process-intelligence/operations/${sessionId}/handoff`,
      payload,
    )
    return response.data
  },

  /** Fetches a process intelligence explorer view by relative path. */
  getProcessView: async <T>(path: string, signal?: AbortSignal): Promise<T> => {
    const response = await HttpClient.getAxiosInstance().get<{ data: T }>(
      `api/v1/process-intelligence/${path}`,
      { signal },
    )
    return response.data.data
  },

  /** Fetches investigation run status or history under `/investigations`. */
  getInvestigation: async <T>(
    path: string,
    signal?: AbortSignal,
  ): Promise<T> => {
    const response = await HttpClient.getAxiosInstance().get<{ data: T }>(
      `api/v1/process-intelligence/investigations${path}`,
      { signal },
    )
    return response.data.data
  },

  /** Starts a new process intelligence AI investigation run. */
  startInvestigation: async (
    payload: Record<string, unknown>,
  ): Promise<unknown> => {
    const response = await HttpClient.getAxiosInstance().post(
      'api/v1/process-intelligence/investigations',
      payload,
    )
    return response.data
  },

  /** Cancels an active process intelligence AI investigation run. */
  cancelInvestigation: async (runId: string): Promise<unknown> => {
    const response = await HttpClient.getAxiosInstance().post(
      `api/v1/process-intelligence/investigations/${runId}/cancel`,
    )
    return response.data
  },
}
