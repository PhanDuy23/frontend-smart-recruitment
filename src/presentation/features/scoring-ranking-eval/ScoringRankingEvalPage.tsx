// Trang gán nhãn relevance 0–3 và đánh giá chất lượng xếp hạng CV theo phiên.
﻿import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
} from '@/presentation/features/cv/cvQueryCache'
import { CvAiEvalSectionHeader } from '@/presentation/features/ai-eval/CvAiEvalSectionHeader'
import { formatSessionOptionLabel } from '@/presentation/features/extraction-accuracy/extractionAccuracyModel'
import { VerticalBars } from '@/presentation/features/gemini-usage/GeminiUsageCharts'
import type {
  RankingPerCvDetailRow,
  ScoringRankingEvalResponse,
} from '@/domain/models/ScoringRankingEval'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import type { CVDetail } from '@/domain/models/CV'
import { cvApi } from '@/infrastructure/services/cvApi'
import {
  getScoringRankingEval,
  saveScoringRankingEvalLabels,
} from '@/infrastructure/services/scoringRankingEvalApi'
import { getRolePermissions } from '@/shared/permissions'
import { queryKeys } from '@/shared/queryKeys'
import { CvRankingScoreDetailDrawer } from './CvRankingScoreDetailDrawer'
import {
  formatFinalScore,
  formatRankingMetric,
  ndcgMetricEntries,
  rankDeltaClass,
  skippedReasonLabel,
} from './scoringRankingEvalModel'

const DEFAULT_K = 10
const DEFAULT_POSITIVE_THRESHOLD = 2

export interface ScoringRankingEvalPageProps {
  sessionId?: string
  initialK?: number
  initialPositiveThreshold?: number
}

export default function ScoringRankingEvalPage({
  sessionId,
  initialK = DEFAULT_K,
  initialPositiveThreshold = DEFAULT_POSITIVE_THRESHOLD,
}: ScoringRankingEvalPageProps) {
  const { user } = useAuth()
  const { recruitmentSessionRepository } = useRepository()
  const queryClient = useQueryClient()
  const navigate = useNavigate({ from: '/scoring-ranking-eval' })
  const { canManageCvs } = getRolePermissions(user?.role)

  const [k, setK] = useState(initialK)
  const [positiveThreshold, setPositiveThreshold] = useState(
    initialPositiveThreshold,
  )
  const [detailCvId, setDetailCvId] = useState<string | null>(null)
  const [labelDraft, setLabelDraft] = useState<Record<string, number>>({})

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.list('scoring-ranking-eval'),
    enabled: canManageCvs,
    queryFn: async ({ signal }) => {
      const res = await recruitmentSessionRepository.list(
        { page: 1, page_size: 100 },
        signal,
      )
      return res.items ?? []
    },
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
  })
  const sessions = sessionsQuery.data ?? []

  const handleSessionChange = (nextId: string) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        session_id: nextId || undefined,
      }),
      replace: true,
    })
  }

  const evalQuery = useQuery({
    queryKey: queryKeys.scoringRankingEval.session(
      sessionId ?? '',
      k,
      positiveThreshold,
    ),
    queryFn: ({ signal }) =>
      getScoringRankingEval(
        {
          recruitment_session_id: sessionId!,
          k,
          positive_threshold: positiveThreshold,
        },
        signal,
      ),
    enabled: Boolean(sessionId) && canManageCvs,
    staleTime: 60_000,
  })

  const sessionCvsQuery = useQuery({
    queryKey: queryKeys.scoringRankingEval.sessionCvs(sessionId ?? ''),
    enabled: Boolean(sessionId) && canManageCvs,
    queryFn: ({ signal }) =>
      cvApi.filterAllPages(
        {
          recruitment_session_id: sessionId!,
          page_size: 100,
          expand: 'basic',
        },
        signal,
      ),
    staleTime: CV_LIST_STALE_TIME,
  })

  const dashboard = evalQuery.data?.dashboard ?? null
  const relevanceScale = dashboard?.relevance_scale ?? {}

  useEffect(() => {
    const fromApi = new Map<string, number>()
    for (const row of dashboard?.ranking_comparison ?? []) {
      fromApi.set(row.cv_id, row.relevance)
    }
    const cvs = sessionCvsQuery.data ?? []
    if (fromApi.size === 0 && cvs.length === 0) {
      setLabelDraft({})
      return
    }
    setLabelDraft((prev) => {
      const next: Record<string, number> = {}
      for (const cv of cvs) {
        next[cv.id] = fromApi.get(cv.id) ?? prev[cv.id] ?? 0
      }
      for (const [cvId, relevance] of fromApi) {
        if (next[cvId] === undefined) next[cvId] = relevance
      }
      return next
    })
  }, [dashboard?.ranking_comparison, sessionId, sessionCvsQuery.data])

  const saveLabelsMutation = useMutation({
    mutationFn: () => {
      const labels = Object.entries(labelDraft).map(([cv_id, relevance]) => ({
        cv_id,
        relevance,
      }))
      if (!sessionId || labels.length === 0) {
        return Promise.reject(new Error('Chưa có nhãn để lưu'))
      }
      return saveScoringRankingEvalLabels(
        { recruitment_session_id: sessionId, labels },
        { k, positive_threshold: positiveThreshold },
      )
    },
    onSuccess: (data) => {
      queryClient.setQueryData(
        queryKeys.scoringRankingEval.session(sessionId!, k, positiveThreshold),
        data,
      )
      if (data.labels_saved) {
        toast.success('Đã lưu nhãn chuyên gia và cập nhật báo cáo.')
      } else {
        toast.success('Đã lưu nhãn.')
      }
    },
    onError: () => {
      toast.error(
        'Không lưu được nhãn. Kiểm tra quyền HR và dữ liệu gửi lên.',
      )
    },
  })

  const metricBars = useMemo(() => {
    const items = dashboard?.metrics_chart.items ?? []
    return items
      .filter((item) => item.value != null && !Number.isNaN(item.value))
      .map((item) => ({
        label: item.metric,
        value: item.value as number,
      }))
  }, [dashboard?.metrics_chart.items])

  const perCvById = useMemo(() => {
    const map = new Map<string, RankingPerCvDetailRow>()
    for (const row of dashboard?.per_cv_detail ?? []) {
      map.set(row.cv_id, row)
    }
    return map
  }, [dashboard?.per_cv_detail])

  const detailRow = useMemo(() => {
    if (!detailCvId || !dashboard) return null
    const comparison = dashboard.ranking_comparison.find(
      (r) => r.cv_id === detailCvId,
    )
    const perCv = perCvById.get(detailCvId)
    if (!comparison && !perCv) return null
    // per_cv_detail thường chỉ có score_detail; hạng/nhãn nằm ở ranking_comparison.
    if (comparison) {
      return { ...comparison, score_detail: perCv?.score_detail ?? null }
    }
    return perCv ?? null
  }, [detailCvId, dashboard, perCvById])

  const ndcgCards = dashboard ? ndcgMetricEntries(dashboard.overview) : []

  if (!canManageCvs) {
    return (
      <main className="ws-page font-sans space-y-6">
        <CvAiEvalSectionHeader
          activeTab="scoring-ranking-eval"
          title="Đo kết quả chấm điểm / xếp hạng"
          subtitle="API scoring-ranking-eval — NDCG, MRR, so sánh hạng hệ thống vs nhãn chuyên gia"
        />
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Đánh giá chấm điểm / xếp hạng chỉ dành cho HR / HR Manager.
        </p>
      </main>
    )
  }

  return (
    <main className="ws-page font-sans space-y-6">
      <CvAiEvalSectionHeader
        activeTab="scoring-ranking-eval"
        title="Đo kết quả chấm điểm / xếp hạng"
        subtitle="API scoring-ranking-eval — NDCG, MRR, so sánh hạng hệ thống vs nhãn chuyên gia"
        toolbar={
          <ScoringRankingEvalToolbar
            sessionId={sessionId}
            sessions={sessions}
            sessionsLoading={sessionsQuery.isLoading}
            onSessionChange={handleSessionChange}
            k={k}
            positiveThreshold={positiveThreshold}
            onKChange={setK}
            onPositiveThresholdChange={setPositiveThreshold}
            isFetching={evalQuery.isFetching}
            onRefresh={() => void evalQuery.refetch()}
          />
        }
      />

      {!sessionId ? (
        <EmptyCard
          title="Chưa chọn phiên"
          body="Truy cập trực tiếp URL với ?session_id=… hoặc chọn phiên ở ô phía trên."
        />
      ) : evalQuery.isLoading ? (
        <EmptyCard title="Đang tải…" body="Đang lấy báo cáo ranking-eval." />
      ) : evalQuery.isError ? (
        <EmptyCard
          title="Không tải được dữ liệu"
          body="Kiểm tra quyền HR và recruitment_session_id."
          action={
            <button
              type="button"
              onClick={() => void evalQuery.refetch()}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              Thử lại
            </button>
          }
        />
      ) : evalQuery.data ? (
        <>
          <section className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
            {evalQuery.data.jd_id ? (
              <span>
                JD:{' '}
                <span className="font-mono text-slate-700 dark:text-slate-200">
                  {evalQuery.data.jd_id}
                </span>
              </span>
            ) : null}
            <span>
              Nhãn: {evalQuery.data.label_count} · Đo được:{' '}
              {evalQuery.data.evaluated_count} CV
            </span>
            {dashboard?.config ? (
              <span title="Tham số đánh giá">{`NDCG@K=${dashboard.config.ndcg_k}, ngưỡng MRR≥${dashboard.config.positive_threshold}`}</span>
            ) : null}
          </section>

          {!evalQuery.data.has_labels ? (
            <EmptyCard
              title="Chưa có nhãn chuyên gia"
              body={
                evalQuery.data.message ??
                'Gán relevance 0–3 cho CV trong phiên rồi lưu để tạo báo cáo.'
              }
            />
          ) : evalQuery.data.evaluated_count === 0 ? (
            <WarningsPanel data={evalQuery.data} />
          ) : !dashboard ? (
            <EmptyCard
              title="Chưa có dashboard"
              body={
                evalQuery.data.message ??
                'Đã có nhãn nhưng chưa tính được metric — xem cảnh báo bên dưới.'
              }
            />
          ) : (
            <>
              <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {ndcgCards.map(({ key, value }) => (
                  <StatCard
                    key={key}
                    label={key.toUpperCase()}
                    value={formatRankingMetric(value)}
                    hint="Chất lượng ranking"
                  />
                ))}
                <StatCard
                  label="MRR"
                  value={formatRankingMetric(dashboard.overview.mrr)}
                  hint={`CV relevance ≥ ${dashboard.config.positive_threshold}`}
                />
                <StatCard
                  label="Spearman"
                  value={formatRankingMetric(dashboard.overview.spearman)}
                  hint="Tương quan hạng điểm vs nhãn"
                />
                <StatCard
                  label="Kendall τ"
                  value={formatRankingMetric(dashboard.overview.kendall_tau)}
                  hint="Tương quan hạng (cặp đảo)"
                />
                <StatCard
                  label="CV trong bảng"
                  value={String(dashboard.overview.cv_count)}
                  hint={`${dashboard.overview.labeled_positive_count} CV tích cực`}
                />
                <StatCard
                  label="Vi phạm giải thích"
                  value={String(
                    dashboard.overview.explainability_violation_count,
                  )}
                  hint={`${dashboard.overview.explainability_violation_cv_count} CV`}
                />
              </section>

              <section className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-4">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Metric tổng hợp
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Nguồn: dashboard.metrics_chart
                </p>
                {metricBars.length > 0 ? (
                  <VerticalBars
                    rows={metricBars}
                    formatValue={(n) => formatRankingMetric(n)}
                  />
                ) : (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Chưa có item biểu đồ.
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] overflow-hidden">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white px-4 pt-4">
                  So sánh thứ hạng
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 px-4 mb-3">
                  Sắp theo hạng hệ thống — click hàng để xem breakdown điểm
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-[#1C2538] text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-2 text-left font-semibold">
                          CV
                        </th>
                        <th className="px-4 py-2 text-right font-semibold">
                          Điểm
                        </th>
                        <th className="px-4 py-2 text-left font-semibold">
                          Nhãn
                        </th>
                        <th className="px-4 py-2 text-right font-semibold">
                          Hạng HT
                        </th>
                        <th className="px-4 py-2 text-right font-semibold">
                          Hạng lý tưởng
                        </th>
                        <th className="px-4 py-2 text-right font-semibold">
                          Δ
                        </th>
                        <th className="px-4 py-2 text-center font-semibold">
                          ĐK
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#222E42]">
                      {dashboard.ranking_comparison.map((row) => (
                        <tr
                          key={row.cv_id}
                          className="hover:bg-slate-50/80 dark:hover:bg-[#1C2538]/50 cursor-pointer"
                          onClick={() => setDetailCvId(row.cv_id)}
                        >
                          <td className="px-4 py-2">
                            <Link
                              to="/recruitment-sessions/$sessionId"
                              params={{ sessionId }}
                              className="font-mono text-[11px] text-teal-700 dark:text-teal-300 hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {row.cv_id.slice(0, 8)}…
                            </Link>
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums font-medium">
                            {formatFinalScore(row.final_score)}
                          </td>
                          <td className="px-4 py-2">
                            <span className="font-semibold tabular-nums">
                              {row.relevance}
                            </span>
                            <span className="text-slate-500 ml-1">
                              {row.relevance_label}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums">
                            {row.system_rank}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums">
                            {row.ideal_rank}
                          </td>
                          <td
                            className={`px-4 py-2 text-right tabular-nums ${rankDeltaClass(row.rank_delta)}`}
                          >
                            {row.rank_delta > 0 ? '+' : ''}
                            {row.rank_delta}
                          </td>
                          <td className="px-4 py-2 text-center">
                            {row.disqualified ? (
                              <span className="inline-flex rounded-full bg-rose-100 dark:bg-rose-950/50 px-2 py-0.5 text-[10px] font-semibold text-rose-800 dark:text-rose-200">
                                Loại ĐK
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {dashboard.explainability_violations.length > 0 ? (
                <section className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-3">
                  <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                    Audit giải thích điểm
                  </h2>
                  <ul className="space-y-2 text-xs text-amber-950 dark:text-amber-100/90">
                    {dashboard.explainability_violations.map((v) => (
                      <li key={v.cv_id}>
                        <span className="font-mono">
                          {v.cv_id.slice(0, 8)}…
                        </span>
                        <ul className="list-disc pl-5 mt-1 text-amber-900/90 dark:text-amber-200/80">
                          {v.issues.map((issue) => (
                            <li key={issue}>{issue}</li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          )}

          {(evalQuery.data.skipped?.length ?? 0) > 0 ? (
            <WarningsPanel data={evalQuery.data} />
          ) : null}

          <LabelFormSection
            sessionCvs={sessionCvsQuery.data ?? []}
            loading={sessionCvsQuery.isLoading}
            relevanceScale={relevanceScale}
            labelDraft={labelDraft}
            onChangeRelevance={(cvId, relevance) =>
              setLabelDraft((prev) => ({ ...prev, [cvId]: relevance }))
            }
            onSave={() => saveLabelsMutation.mutate()}
            saving={saveLabelsMutation.isPending}
            disabled={!sessionId || Object.keys(labelDraft).length === 0}
          />
        </>
      ) : null}

      <CvRankingScoreDetailDrawer
        row={detailRow}
        onClose={() => setDetailCvId(null)}
      />
    </main>
  )
}

function ScoringRankingEvalToolbar({
  sessionId,
  sessions,
  sessionsLoading,
  onSessionChange,
  k,
  positiveThreshold,
  onKChange,
  onPositiveThresholdChange,
  isFetching,
  onRefresh,
}: {
  sessionId?: string
  sessions: RecruitmentSession[]
  sessionsLoading: boolean
  onSessionChange: (sessionId: string) => void
  k: number
  positiveThreshold: number
  onKChange: (n: number) => void
  onPositiveThresholdChange: (n: number) => void
  isFetching: boolean
  onRefresh: () => void
}) {
  return (
    <>
      <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300 min-w-[220px]">
        <span className="font-semibold">Phiên tuyển dụng</span>
        <select
          value={sessionId ?? ''}
          disabled={sessionsLoading}
          onChange={(e) => onSessionChange(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3 py-2 text-xs text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-50"
        >
          <option value="">
            {sessionsLoading ? 'Đang tải phiên…' : '— Chọn phiên —'}
          </option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {formatSessionOptionLabel(s)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300 w-20">
        <span className="font-semibold">K (NDCG)</span>
        <input
          type="number"
          min={1}
          max={100}
          value={k}
          onChange={(e) => onKChange(Number(e.target.value) || DEFAULT_K)}
          className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-2 py-2 text-xs"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300 w-24">
        <span className="font-semibold">Ngưỡng +</span>
        <input
          type="number"
          min={0}
          max={3}
          step={0.5}
          value={positiveThreshold}
          onChange={(e) =>
            onPositiveThresholdChange(
              Number(e.target.value) ?? DEFAULT_POSITIVE_THRESHOLD,
            )
          }
          className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-2 py-2 text-xs"
        />
      </label>
      <button
        type="button"
        disabled={!sessionId || isFetching}
        onClick={onRefresh}
        className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1C2538] transition cursor-pointer disabled:opacity-50"
      >
        {isFetching ? 'Đang tải...' : '↻ Làm mới'}
      </button>
    </>
  )
}

function LabelFormSection({
  sessionCvs,
  loading,
  relevanceScale,
  labelDraft,
  onChangeRelevance,
  onSave,
  saving,
  disabled,
}: {
  sessionCvs: CVDetail[]
  loading: boolean
  relevanceScale: Record<string, string>
  labelDraft: Record<string, number>
  onChangeRelevance: (cvId: string, relevance: number) => void
  onSave: () => void
  saving: boolean
  disabled: boolean
}) {
  const scaleEntries = [0, 1, 2, 3].map((n) => ({
    value: n,
    label: relevanceScale[String(n)] ?? `Mức ${n}`,
  }))

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Gán nhãn chuyên gia (0–3)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {scaleEntries.map((e) => `${e.value}: ${e.label}`).join(' · ')}
          </p>
        </div>
        <button
          type="button"
          disabled={disabled || saving}
          onClick={onSave}
          className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Đang lưu…' : 'Lưu nhãn (PUT)'}
        </button>
      </div>
      {loading ? (
        <p className="text-xs text-slate-500">Đang tải danh sách CV phiên…</p>
      ) : sessionCvs.length === 0 ? (
        <p className="text-xs text-slate-500">Phiên chưa có CV.</p>
      ) : (
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="text-slate-500 dark:text-slate-400">
              <tr>
                <th className="text-left py-2 pr-3 font-semibold">Ứng viên</th>
                <th className="text-left py-2 font-semibold w-48">Relevance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#222E42]">
              {sessionCvs.map((cv) => (
                <tr key={cv.id}>
                  <td className="py-2 pr-3">
                    <p className="font-medium text-slate-800 dark:text-slate-100">
                      {cv.candidate?.full_name || cv.title}
                    </p>
                    <p className="font-mono text-[10px] text-slate-500">
                      {cv.id.slice(0, 8)}…
                    </p>
                  </td>
                  <td className="py-2">
                    <select
                      value={labelDraft[cv.id] ?? 0}
                      onChange={(e) =>
                        onChangeRelevance(cv.id, Number(e.target.value))
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-2 py-1.5 cursor-pointer"
                    >
                      {scaleEntries.map((e) => (
                        <option key={e.value} value={e.value}>
                          {e.value} — {e.label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function WarningsPanel({ data }: { data: ScoringRankingEvalResponse }) {
  return (
    <section className="rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 p-4 space-y-2 text-xs text-rose-950 dark:text-rose-100">
      <h2 className="text-sm font-semibold">Cảnh báo đánh giá</h2>
      {data.message ? <p>{data.message}</p> : null}
      {(data.missing_cv_ids?.length ?? 0) > 0 ? (
        <p>
          CV id không hợp lệ:{' '}
          <span className="font-mono">
            {data.missing_cv_ids!.slice(0, 5).join(', ')}
          </span>
        </p>
      ) : null}
      {(data.wrong_session_cv_ids?.length ?? 0) > 0 ? (
        <p>
          CV không thuộc phiên:{' '}
          <span className="font-mono">
            {data.wrong_session_cv_ids!.slice(0, 5).join(', ')}
          </span>
        </p>
      ) : null}
      {(data.skipped?.length ?? 0) > 0 ? (
        <ul className="list-disc pl-5 space-y-1">
          {data.skipped!.map((s) => (
            <li key={`${s.cv_id}-${s.reason}`}>
              <span className="font-mono">{s.cv_id.slice(0, 8)}…</span>:{' '}
              {skippedReasonLabel(s.reason)}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint: string
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="text-xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
        {value}
      </p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
        {hint}
      </p>
    </div>
  )
}

function EmptyCard({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-8 text-center space-y-3">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
        {title}
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
        {body}
      </p>
      {action}
    </div>
  )
}