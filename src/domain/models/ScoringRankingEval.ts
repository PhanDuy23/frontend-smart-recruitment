export interface RankingEvalLabelItem {
  cv_id: string
  relevance: number
}

export interface RankingEvalLabelsRequest {
  recruitment_session_id: string
  labels: RankingEvalLabelItem[]
}

export interface RankingEvalConfig {
  ndcg_k: number
  positive_threshold: number
}

export interface RankingEvalOverview {
  cv_count: number
  labeled_positive_count: number
  explainability_violation_count: number
  explainability_violation_cv_count: number
  mrr: number | null
  spearman: number | null
  kendall_tau: number | null
  [metricKey: string]: number | null | undefined
}

export interface MetricsChartItem {
  metric: string
  value: number | null
}

export interface RankingComparisonRow {
  cv_id: string
  final_score: number
  relevance: number
  relevance_label: string
  system_rank: number
  ideal_rank: number
  rank_delta: number
  disqualified: boolean
}

export interface RankingScoreDetail {
  final_score: number
  disqualified: boolean
  component_scores: Record<string, number>
  penalty_total: number
  reasons: Record<string, unknown>
}

export interface RankingPerCvDetailRow extends RankingComparisonRow {
  score_detail?: RankingScoreDetail | null
}

export interface ExplainabilityViolation {
  cv_id: string
  issues: string[]
}

export interface RankingEvalDashboard {
  config: RankingEvalConfig
  overview: RankingEvalOverview
  metrics_chart: { items: MetricsChartItem[] }
  ranking_comparison: RankingComparisonRow[]
  per_cv_detail: RankingPerCvDetailRow[]
  relevance_scale: Record<string, string>
  explainability_violations: ExplainabilityViolation[]
}

export interface RankingEvalSkipped {
  cv_id: string
  reason: string
}

export interface ScoringRankingEvalResponse {
  recruitment_session_id: string
  jd_id?: string | null
  label_count: number
  evaluated_count: number
  has_labels: boolean
  labels_saved?: boolean
  message?: string | null
  dashboard: RankingEvalDashboard | null
  skipped?: RankingEvalSkipped[]
  missing_cv_ids?: string[]
  wrong_session_cv_ids?: string[]
}