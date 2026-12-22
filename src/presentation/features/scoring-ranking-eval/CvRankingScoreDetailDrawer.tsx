// Drawer xem chi tiết điểm thành phần khi đánh giá xếp hạng CV.
import type { RankingPerCvDetailRow } from '@/domain/models/ScoringRankingEval'
import {
  formatFinalScore,
  formatRankingMetric,
} from './scoringRankingEvalModel'

interface CvRankingScoreDetailDrawerProps {
  row: RankingPerCvDetailRow | null
  onClose: () => void
}

export function CvRankingScoreDetailDrawer({
  row,
  onClose,
}: CvRankingScoreDetailDrawerProps) {
  if (!row) return null

  const detail = row.score_detail

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
      role="presentation"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full overflow-y-auto bg-white dark:bg-[#131926] border-l border-slate-200 dark:border-[#222E42] shadow-xl p-5 space-y-4"
        role="dialog"
        aria-labelledby="ranking-score-detail-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="ranking-score-detail-title"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Chi tiết điểm & thứ hạng
            </h2>
            <p className="text-[11px] font-mono text-slate-500 mt-1">
              {row.cv_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-[#222E42] px-2 py-1 text-xs cursor-pointer"
          >
            Đóng
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-2 text-xs">
          <Metric label="Điểm hệ thống" value={formatFinalScore(row.final_score)} />
          <Metric
            label="Nhãn chuyên gia"
            value={formatRelevance(row.relevance, row.relevance_label)}
          />
          <Metric
            label="Hạng hệ thống"
            value={formatOptionalInt(row.system_rank)}
          />
          <Metric
            label="Hạng lý tưởng"
            value={formatOptionalInt(row.ideal_rank)}
          />
          <Metric label="Lệch hạng" value={formatRankDelta(row.rank_delta)} />
          <Metric
            label="Điều kiện"
            value={row.disqualified ? 'Không đạt' : 'Đạt'}
          />
        </dl>

        {!detail ? (
          <p className="text-xs text-slate-500">
            Backend chưa trả breakdown `score_detail` cho CV này.
          </p>
        ) : (
          <>
            <section>
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100 mb-2">
                Thành phần điểm
              </h3>
              <ul className="space-y-1 text-xs">
                {Object.entries(detail.component_scores).map(([key, value]) => (
                  <li
                    key={key}
                    className="flex justify-between gap-2 text-slate-600 dark:text-slate-300"
                  >
                    <span className="font-mono text-[11px]">{key}</span>
                    <span className="tabular-nums">
                      {formatRankingMetric(value, 2)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="text-xs text-slate-600 dark:text-slate-300">
              <p>
                Tổng penalty:{' '}
                <span className="font-semibold tabular-nums">
                  {formatRankingMetric(detail.penalty_total, 2)}
                </span>
              </p>
            </section>
            {Object.keys(detail.reasons).length > 0 ? (
              <section>
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100 mb-2">
                  Lý do / giải thích
                </h3>
                <pre className="text-[10px] whitespace-pre-wrap break-words rounded-lg bg-slate-50 dark:bg-[#1C2538] p-3 text-slate-600 dark:text-slate-300 max-h-48 overflow-auto">
                  {JSON.stringify(detail.reasons, null, 2)}
                </pre>
              </section>
            ) : null}
          </>
        )}
      </aside>
    </div>
  )
}

function formatRelevance(relevance: number | undefined, label: string | undefined) {
  const r = relevance != null ? String(relevance) : '—'
  return label ? `${r} — ${label}` : r
}

function formatOptionalInt(value: number | undefined) {
  return value != null && Number.isFinite(value) ? String(value) : '—'
}

function formatRankDelta(delta: number | undefined) {
  if (delta == null || !Number.isFinite(delta)) return '—'
  if (delta === 0) return '0'
  return `${delta > 0 ? '+' : ''}${delta}`
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-100 dark:border-[#222E42] px-2 py-1.5">
      <dt className="text-[10px] text-slate-500">{label}</dt>
      <dd className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
        {value}
      </dd>
    </div>
  )
}