// Trang đánh giá độ chính xác trích xuất AI của các CV trong phiên.
import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
} from '@/presentation/features/cv/cvQueryCache'
import { getRolePermissions } from '@/shared/permissions'
import { queryKeys } from '@/shared/queryKeys'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { getSessionExtractionAccuracy } from '@/infrastructure/services/extractionAccuracyApi'
import { CvAiEvalSectionHeader } from '@/presentation/features/ai-eval/CvAiEvalSectionHeader'
import { VerticalBars } from '@/presentation/features/gemini-usage/GeminiUsageCharts'
import {
  DualRateBars,
  ListMetricsBars,
} from './ExtractionAccuracyCharts'
import { CvExtractionAccuracyDetailModal } from './CvExtractionAccuracyDetailModal'
import {
  LIST_SECTION_ORDER,
  accuracyHeatClass,
  formatAccuracyPct,
  formatSessionOptionLabel,
} from './extractionAccuracyModel'

export interface ExtractionAccuracyPageProps {
  sessionId?: string
  initialCvId?: string
  initialMonthsTolerance?: number
}

export default function ExtractionAccuracyPage({
  sessionId,
  initialCvId,
  initialMonthsTolerance = 2,
}: ExtractionAccuracyPageProps) {
  const { user } = useAuth()
  const { recruitmentSessionRepository } = useRepository()
  const navigate = useNavigate({ from: '/extraction-accuracy' })
  const { canManageCvs } = getRolePermissions(user?.role)
  const [monthsTolerance, setMonthsTolerance] = useState(initialMonthsTolerance)
  const [detailCvId, setDetailCvId] = useState<string | null>(
    initialCvId ?? null,
  )

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.list('extraction-accuracy'),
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
        cv_id: undefined,
      }),
      replace: true,
    })
  }

  const query = useQuery({
    queryKey: queryKeys.extractionAccuracy.session(
      sessionId ?? '',
      monthsTolerance,
    ),
    queryFn: ({ signal }) =>
      getSessionExtractionAccuracy(
        {
          recruitment_session_id: sessionId!,
          months_tolerance: monthsTolerance,
        },
        signal,
      ),
    enabled: Boolean(sessionId) && canManageCvs,
    staleTime: 60_000,
  })

  const dashboard = query.data?.dashboard ?? null

  const identityBars = useMemo(
    () =>
      (dashboard?.identity_contact.fields ?? []).map((f) => ({
        label: f.label,
        value: f.accuracy ?? 0,
      })),
    [dashboard?.identity_contact.fields],
  )

  const workBars = useMemo(
    () =>
      (dashboard?.experience_time.work_fields ?? []).map((f) => ({
        label: f.label,
        value: f.pair_field_accuracy ?? 0,
      })),
    [dashboard?.experience_time.work_fields],
  )

  const monthsField = useMemo(
    () =>
      dashboard?.experience_time.fields.find((f) =>
        f.field_id.includes('total_months'),
      ),
    [dashboard?.experience_time.fields],
  )

  const listMetricRows = useMemo(() => {
    const lists = dashboard?.skills_education_cert_lang.lists
    if (!lists) return []
    return LIST_SECTION_ORDER.map(({ key, short }) => {
      const section = lists[key]
      if (!section) return null
      return {
        label: section.label || short,
        precision: section.mean_precision,
        recall: section.mean_recall,
        f1: section.mean_f1,
        spurious: section.mean_spurious_rate,
      }
    }).filter(Boolean) as {
      label: string
      precision: number
      recall: number
      f1: number
      spurious: number
    }[]
  }, [dashboard?.skills_education_cert_lang.lists])

  const spuriousByCv = useMemo(() => {
    const lists = dashboard?.skills_education_cert_lang.lists
    if (!lists) return new Map<string, string[]>()
    const map = new Map<string, string[]>()
    for (const { key } of LIST_SECTION_ORDER) {
      for (const row of lists[key]?.per_cv ?? []) {
        if (!row.spurious_items.length) continue
        const prev = map.get(row.cv_id) ?? []
        map.set(row.cv_id, [...prev, ...row.spurious_items])
      }
    }
    return map
  }, [dashboard?.skills_education_cert_lang.lists])

  if (!canManageCvs) {
    return (
      <main className="ws-page font-sans space-y-6">
        <CvAiEvalSectionHeader
          activeTab="extraction-accuracy"
          title="Độ chính xác trích xuất CV"
          subtitle="So sánh snapshot AI (baseline) với profile HR đã hiệu chỉnh"
        />
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Báo cáo độ chính xác extract chỉ dành cho HR / HR Manager.
        </p>
      </main>
    )
  }

  return (
    <main className="ws-page font-sans space-y-6">
      <CvAiEvalSectionHeader
        activeTab="extraction-accuracy"
        title="Độ chính xác trích xuất CV"
        subtitle="So sánh snapshot AI (baseline) với profile HR đã hiệu chỉnh"
        toolbar={
          <ExtractionAccuracyToolbar
            sessionId={sessionId}
            sessions={sessions}
            sessionsLoading={sessionsQuery.isLoading}
            onSessionChange={handleSessionChange}
            monthsTolerance={monthsTolerance}
            onMonthsToleranceChange={setMonthsTolerance}
            isFetching={query.isFetching}
            onRefresh={() => void query.refetch()}
          />
        }
      />

      {!sessionId ? (
        <EmptyCard
          title="Chưa chọn phiên"
          body="Chọn phiên tuyển dụng ở ô phía trên để tải báo cáo độ chính xác extract."
        />
      ) : query.isLoading ? (
        <EmptyCard title="Đang tải…" body="Đang lấy dashboard từ API." />
      ) : query.isError ? (
        <EmptyCard
          title="Không tải được dữ liệu"
          body="Kiểm tra quyền HR và recruitment_session_id."
          action={
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              Thử lại
            </button>
          }
        />
      ) : query.data ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Độ chính xác field (TB)"
              value={formatAccuracyPct(
                query.data.overall?.mean_field_accuracy ?? null,
              )}
              hint="So khớp scalar & entity theo phiên"
            />
            <StatCard
              label="Macro entity F1 (TB)"
              value={formatAccuracyPct(
                query.data.overall?.mean_macro_entity_f1 ?? null,
              )}
              hint="Trung bình F1 các nhóm danh sách / KN"
            />
            <StatCard
              label="CV đã đánh giá"
              value={`${query.data.evaluated_count}/${query.data.cv_count}`}
              hint={`${query.data.with_baseline} có baseline extract`}
            />
            <StatCard
              label="Dung sai tháng KN"
              value={`±${query.data.months_tolerance}`}
              hint="months_tolerance khi so tổng tháng KN"
            />
          </section>

          {!dashboard ? (
            <EmptyCard
              title="Chưa có dữ liệu đánh giá"
              body="Chưa có CV nào trong phiên có baseline và ground truth để so sánh. Upload CV, chờ extract, rồi HR hiệu chỉnh profile."
            />
          ) : (
            <>
              <section className="grid gap-4 lg:grid-cols-2">
                <ChartPanel
                  title="Định danh & liên hệ"
                  subtitle="Exact match theo trường (accuracy)"
                >
                  {identityBars.length > 0 ? (
                    <VerticalBars
                      rows={identityBars}
                      formatValue={(n) => formatAccuracyPct(n)}
                    />
                  ) : (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      Chưa có trường nào.
                    </p>
                  )}
                </ChartPanel>

                <ChartPanel
                  title="Kinh nghiệm làm việc"
                  subtitle="Độ chính xác theo cặp field trong entity KN"
                >
                  {workBars.length > 0 ? (
                    <VerticalBars
                      rows={workBars}
                      formatValue={(n) => formatAccuracyPct(n)}
                    />
                  ) : (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      Chưa có work_fields.
                    </p>
                  )}
                </ChartPanel>

                <ChartPanel
                  title="Tổng tháng kinh nghiệm"
                  subtitle="Exact vs tolerance (± tháng)"
                >
                  {monthsField ? (
                    <DualRateBars
                      rows={[
                        {
                          label: monthsField.label,
                          exact: monthsField.exact_match_rate,
                          tolerance: monthsField.tolerance_match_rate ?? null,
                        },
                      ]}
                    />
                  ) : (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      Không có trường total_months_of_experience.
                    </p>
                  )}
                  {monthsField?.mean_absolute_error != null ? (
                    <p className="text-[11px] text-slate-500 mt-2">
                      MAE trung bình:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {monthsField.mean_absolute_error.toFixed(1)}
                      </strong>{' '}
                      tháng
                    </p>
                  ) : null}
                  {dashboard.experience_time.work_entity_f1 != null ? (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Work entity F1 (phiên):{' '}
                      {formatAccuracyPct(
                        dashboard.experience_time.work_entity_f1,
                      )}
                    </p>
                  ) : null}
                </ChartPanel>

                <ChartPanel
                  title="Kỹ năng, học vấn, chứng chỉ, ngôn ngữ"
                  subtitle="Precision / Recall / F1 / spurious rate (TB phiên)"
                >
                  {listMetricRows.length > 0 ? (
                    <ListMetricsBars rows={listMetricRows} />
                  ) : (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      Chưa có list metrics.
                    </p>
                  )}
                </ChartPanel>
              </section>

              <section className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-[#222E42]">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Tóm tắt theo CV
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Bấm một dòng để xem chi tiết field / danh sách. Màu ô = mức
                    accuracy.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-[#0F1419] text-slate-600 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-2 font-semibold">CV</th>
                        <th className="px-4 py-2 font-semibold text-right">
                          Field acc.
                        </th>
                        <th className="px-4 py-2 font-semibold text-right">
                          Macro F1
                        </th>
                        <th className="px-4 py-2 font-semibold text-right">
                          Định danh
                        </th>
                        <th className="px-4 py-2 font-semibold text-right">
                          KN & thời gian
                        </th>
                        <th className="px-4 py-2 font-semibold">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#222E42]">
                      {dashboard.per_cv_summary.map((row) => {
                        const spurious = spuriousByCv.get(row.cv_id)
                        return (
                          <tr
                            key={row.cv_id}
                            className="text-slate-700 dark:text-slate-200 hover:bg-slate-50/80 dark:hover:bg-[#1C2538]/50 cursor-pointer"
                            onClick={() => setDetailCvId(row.cv_id)}
                          >
                            <td className="px-4 py-2 font-mono text-[11px]">
                              {row.cv_id.slice(0, 8)}…
                            </td>
                            <HeatCell value={row.field_accuracy} />
                            <HeatCell value={row.macro_entity_f1} />
                            <HeatCell value={row.identity_contact_accuracy} />
                            <HeatCell value={row.experience_time_accuracy} />
                            <td
                              className="px-4 py-2 text-[10px] text-slate-500 max-w-[180px] truncate"
                              title={spurious?.join(', ')}
                            >
                              {spurious?.length
                                ? `Thừa/bịa: ${spurious.slice(0, 2).join(', ')}${spurious.length > 2 ? '…' : ''}`
                                : '—'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      ) : null}

      <CvExtractionAccuracyDetailModal
        cvId={detailCvId}
        monthsTolerance={monthsTolerance}
        onClose={() => setDetailCvId(null)}
      />
    </main>
  )
}

function ExtractionAccuracyToolbar({
  sessionId,
  sessions,
  sessionsLoading,
  onSessionChange,
  monthsTolerance,
  onMonthsToleranceChange,
  isFetching,
  onRefresh,
}: {
  sessionId?: string
  sessions: RecruitmentSession[]
  sessionsLoading: boolean
  onSessionChange: (sessionId: string) => void
  monthsTolerance: number
  onMonthsToleranceChange: (n: number) => void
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
        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          Dung sai tháng KN
          <input
            type="range"
            min={0}
            max={12}
            value={monthsTolerance}
            onChange={(e) =>
              onMonthsToleranceChange(Number(e.target.value))
            }
            className="w-32 accent-teal-600"
          />
          <span className="tabular-nums font-semibold w-6">{monthsTolerance}</span>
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

function ChartPanel({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-4">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
        {title}
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
        {subtitle}
      </p>
      {children}
    </div>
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

function HeatCell({ value }: { value: number | null }) {
  return (
    <td
      className={`px-4 py-2 text-right tabular-nums font-medium ${accuracyHeatClass(value)}`}
    >
      {formatAccuracyPct(value)}
    </td>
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