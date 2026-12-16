import { describe, expect, it } from 'vitest'
import type { RankingEvalOverview } from '@/domain/models/ScoringRankingEval'
import {
  ndcgMetricEntries,
  rankDeltaClass,
  skippedReasonLabel,
} from '@/presentation/features/scoring-ranking-eval/scoringRankingEvalModel'

describe('scoringRankingEvalModel', () => {
  it('extracts ndcg@ keys from overview', () => {
    const overview: RankingEvalOverview = {
      cv_count: 3,
      labeled_positive_count: 1,
      explainability_violation_count: 0,
      explainability_violation_cv_count: 0,
      mrr: 0.5,
      spearman: null,
      kendall_tau: null,
      'ndcg@10': 0.82,
      'ndcg@3': 0.71,
    }
    expect(ndcgMetricEntries(overview).map((e) => e.key)).toEqual([
      'ndcg@10',
      'ndcg@3',
    ])
  })

  it('maps skipped reasons to Vietnamese labels', () => {
    expect(skippedReasonLabel('not_in_session')).toContain('phiên')
    expect(skippedReasonLabel('scoring_data_unavailable')).toContain('chấm')
  })

  it('highlights large rank deltas', () => {
    expect(rankDeltaClass(0)).not.toContain('rose')
    expect(rankDeltaClass(5)).toContain('rose')
  })
})