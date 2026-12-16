import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import type {
  RankingEvalLabelsRequest,
  ScoringRankingEvalResponse,
} from '@/domain/models/ScoringRankingEval'

export interface ScoringRankingEvalQueryParams {
  recruitment_session_id: string
  k?: number
  positive_threshold?: number
}

export interface SaveRankingEvalLabelsParams {
  k?: number
  positive_threshold?: number
}

const SESSION_RANKING_EVAL_TIMEOUT_MS = 200_000

export async function getScoringRankingEval(
  params: ScoringRankingEvalQueryParams,
  signal?: AbortSignal,
): Promise<ScoringRankingEvalResponse> {
  const res = await HttpClient.getAxiosInstance().get<{
    data: ScoringRankingEvalResponse
  }>(Endpoints.Scoring.RANKING_EVAL, {
    params,
    signal,
    timeout: SESSION_RANKING_EVAL_TIMEOUT_MS,
  })
  return res.data.data
}

export async function saveScoringRankingEvalLabels(
  body: RankingEvalLabelsRequest,
  query: SaveRankingEvalLabelsParams = {},
  signal?: AbortSignal,
): Promise<ScoringRankingEvalResponse> {
  const res = await HttpClient.getAxiosInstance().put<{
    data: ScoringRankingEvalResponse
  }>(Endpoints.Scoring.RANKING_EVAL, body, {
    params: query,
    signal,
    timeout: SESSION_RANKING_EVAL_TIMEOUT_MS,
  })
  return res.data.data
}