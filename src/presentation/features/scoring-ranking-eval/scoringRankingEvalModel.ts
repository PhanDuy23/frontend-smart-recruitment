// Hàm chuẩn hóa dữ liệu báo cáo đánh giá chất lượng xếp hạng (ranking eval).
import type { RankingEvalOverview } from '@/domain/models/ScoringRankingEval'

const OVERVIEW_META_KEYS = new Set([
  'cv_count',
  'labeled_positive_count',
  'explainability_violation_count',
  'explainability_violation_cv_count',
  'mrr',
  'spearman',
  'kendall_tau',
])

export function formatRankingMetric(
  value: number | null | undefined,
  digits = 3,
): string {
  if (value == null || Number.isNaN(value)) return '—'
  return value.toFixed(digits)
}

export function formatFinalScore(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  return value.toFixed(1)
}

export function ndcgMetricEntries(
  overview: RankingEvalOverview,
): { key: string; value: number | null }[] {
  return Object.entries(overview)
    .filter(([key]) => key.toLowerCase().startsWith('ndcg@'))
    .map(([key, raw]) => ({
      key,
      value: typeof raw === 'number' ? raw : null,
    }))
    .sort((a, b) => a.key.localeCompare(b.key))
}

export function rankDeltaClass(delta: number): string {
  const abs = Math.abs(delta)
  if (abs >= 5) {
    return 'bg-rose-100 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200 font-semibold'
  }
  if (abs >= 2) {
    return 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
  }
  return 'text-slate-700 dark:text-slate-200'
}

export function skippedReasonLabel(reason: string): string {
  switch (reason) {
    case 'not_in_session':
      return 'CV không thuộc phiên'
    case 'scoring_data_unavailable':
      return 'Chưa có dữ liệu chấm điểm'
    default:
      return reason
  }
}

export function isOverviewScalarMetric(key: string): boolean {
  return !OVERVIEW_META_KEYS.has(key) && key.toLowerCase().startsWith('ndcg@')
}