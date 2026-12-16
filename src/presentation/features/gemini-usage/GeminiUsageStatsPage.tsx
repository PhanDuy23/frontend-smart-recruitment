import { useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { GeminiUsageItem } from '@/infrastructure/services/geminiUsageApi'
import { getGeminiUsageSummaryWithAllItems } from '@/infrastructure/services/geminiUsageApi'
import {
  DonutShare,
  HorizontalStackedBars,
  ProfileDepthGroupedBars,
  ProfileDepthLineChart,
  VerticalBars,
} from './GeminiUsageCharts'
import {
  aggregateOperationsByType,
  aggregatePipelineTiming,
  buildCvOperationTimeline,
  buildProfileDepthComparisonMetrics,
  formatComparisonMetricValue,
  formatDurationMs,
  formatTokens,
  formatUsd,
  itemCallDurationMs,
  operationLabel,
  profileSharePct,
  resolveProfileDepthByOperation,
} from './geminiUsageModel'

export default function GeminiUsageStatsPage() {
  const query = useQuery({
    queryKey: ['gemini-usage-summary'],
    queryFn: ({ signal }) => getGeminiUsageSummaryWithAllItems(signal),
    staleTime: 60_000,
  })

  const data = query.data
  const operationStats = useMemo(
    () => aggregateOperationsByType(data?.items ?? []),
    [data?.items],
  )
  const pipelineTiming = useMemo(
    () => aggregatePipelineTiming(data?.items ?? []),
    [data?.items],
  )

  const callShareData = useMemo(
    () =>
      operationStats.map((row) => ({
        label: row.label,
        value: row.calls,
      })),
    [operationStats],
  )

  const tokenStackData = useMemo(
    () =>
      operationStats.map((row) => ({
        label: row.label,
        prompt: row.prompt_tokens,
        output: row.candidates_tokens,
      })),
    [operationStats],
  )

  const avgDurationBars = useMemo(
    () =>
      operationStats.map((row) => ({
        label: row.label,
        value: row.avg_duration_ms,
      })),
    [operationStats],
  )

  const pipelineBars = useMemo(
    () =>
      pipelineTiming.map((row) => ({
        label: row.label,
        value: row.avg_ms,
      })),
    [pipelineTiming],
  )

  const cvTimeline = useMemo(
    () => buildCvOperationTimeline(data?.items ?? []),
    [data?.items],
  )

  const profileDepthOps = useMemo(
    () => resolveProfileDepthByOperation(data?.by_operation),
    [data?.by_operation],
  )

  const profileDepthMetrics = useMemo(
    () =>
      buildProfileDepthComparisonMetrics(
        profileDepthOps.profile,
        profileDepthOps.depth,
      ),
    [profileDepthOps],
  )

  const profileDepthChartRows = useMemo(
    () =>
      profileDepthMetrics.map((row) => ({
        label: row.label,
        profileValue: row.profileValue,
        depthValue: row.depthValue,
        kind: row.kind,
      })),
    [profileDepthMetrics],
  )

  return (
    <main className="ws-page font-sans space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Thống kê token Gemini — xử lý CV
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {data
              ? `Model ${data.model} · ${data.cv_files_with_usage} file CV có ghi nhận usage`
              : 'Tổng hợp từ extraction_report (llm)'}
          </p>
        </div>
        <button
          type="button"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
          className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1C2538] transition cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          {query.isFetching ? 'Đang tải...' : '↻ Làm mới'}
        </button>
      </div>

      {query.isLoading ? (
        <div
          role="status"
          className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-12 text-center text-xs text-slate-500 dark:text-slate-400"
        >
          Đang tải thống kê...
        </div>
      ) : query.isError ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-6 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <span>Không thể tải dữ liệu từ API gemini-usage/summary.</span>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700 transition cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : data ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Tổng token',
                value: formatTokens(data.total_tokens),
                hint: `${formatTokens(data.total_prompt_tokens)} prompt · ${formatTokens(data.total_candidates_tokens)} output`,
              },
              {
                label: 'Chi phí ước tính',
                value: formatUsd(data.estimated_cost_usd),
                hint: 'Toàn bộ file có usage',
              },
              {
                label: 'Thời gian LLM',
                value: formatDurationMs(data.total_duration_ms),
                hint: 'Tổng duration_ms các lần gọi',
              },
              {
                label: 'Số file CV',
                value: String(data.cv_files_with_usage),
                hint: `${data.items.length} bản ghi đã tải cho biểu đồ`,
              },
            ].map((card) => (
              <StatCard
                key={card.label}
                label={card.label}
                value={card.value}
                hint={card.hint}
              />
            ))}
          </section>

          {profileDepthMetrics.length > 0 ? (
            <section className="grid gap-4 lg:grid-cols-2">
              <ChartPanel
                title="So sánh cv_profile và cv_depth"
                subtitle="Tổng hợp toàn hệ thống từ by_operation (API summary)"
              >
                <ProfileDepthComparisonTable rows={profileDepthMetrics} />
              </ChartPanel>

              <ChartPanel
                title="Biểu đồ so sánh theo chỉ số"
                subtitle="Cùng thang đo cho từng cặp profile / depth"
              >
                <ProfileDepthGroupedBars rows={profileDepthChartRows} />
              </ChartPanel>
            </section>
          ) : null}

          {operationStats.length === 0 ? (
            <StatCard
              label="Chưa có dữ liệu xử lý"
              value="—"
              hint="Chưa có file CV nào ghi nhận block llm trong extraction_report."
            />
          ) : (
            <section className="grid gap-4 lg:grid-cols-2">
              <ChartPanel
                title="Số lượt gọi theo loại xử lý"
                subtitle="cv_profile, cv_depth và các operation khác"
              >
                <DonutShare rows={callShareData} />
              </ChartPanel>

              <ChartPanel
                title="Token theo loại xử lý"
                subtitle="Prompt (đầu vào) vs output (candidates)"
              >
                <HorizontalStackedBars rows={tokenStackData} />
              </ChartPanel>

              <ChartPanel
                title="Thời gian trung bình mỗi lượt gọi"
                subtitle="duration_ms trung bình theo operation"
              >
                <VerticalBars
                  rows={avgDurationBars}
                  formatValue={formatDurationMs}
                />
              </ChartPanel>

              <ChartPanel
                title="Pipeline xử lý CV (trung bình / file)"
                subtitle="Parse · LLM · persist"
              >
                <VerticalBars rows={pipelineBars} formatValue={formatDurationMs} />
              </ChartPanel>
            </section>
          )}

          {cvTimeline.length > 0 ? (
            <section className="grid gap-4">
              <ChartPanel
                title="Thời gian LLM theo thứ tự xử lý CV"
                subtitle="Trục ngang: recorded_at (cũ → mới) · Đường profile và depth"
              >
                <ProfileDepthLineChart
                  points={cvTimeline}
                  profileValues={cvTimeline.map((p) => p.profile_duration_ms)}
                  depthValues={cvTimeline.map((p) => p.depth_duration_ms)}
                  formatValue={formatDurationMs}
                />
              </ChartPanel>

              <ChartPanel
                title="Token theo thứ tự xử lý CV"
                subtitle="total_tokens mỗi lượt gọi cv_profile / cv_depth"
              >
                <ProfileDepthLineChart
                  points={cvTimeline}
                  profileValues={cvTimeline.map((p) => p.profile_tokens)}
                  depthValues={cvTimeline.map((p) => p.depth_tokens)}
                  formatValue={(n) => n.toLocaleString()}
                />
              </ChartPanel>
            </section>
          ) : null}

          {data.items.length > 0 ? (
            <section className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-[#222E42]">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Chi tiết gần đây
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Sắp xếp theo recorded_at mới nhất (tối đa {data.items.length}{' '}
                  dòng đã tải)
                </p>
              </div>
              <DetailTable items={data.items.slice(0, 15)} />
            </section>
          ) : null}
        </>
      ) : null}
    </main>
  )
}

function ProfileDepthComparisonTable({
  rows,
}: {
  rows: ReturnType<typeof buildProfileDepthComparisonMetrics>
}) {
  const tokenRow = rows.find((r) => r.id === 'total_tokens')
  const tokenShareProfile =
    tokenRow != null &&
    tokenRow.profileValue != null &&
    tokenRow.depthValue != null
      ? profileSharePct(tokenRow.profileValue, tokenRow.depthValue)
      : null

  return (
    <div className="space-y-3">
      {tokenShareProfile != null ? (
        <div className="rounded-xl bg-slate-50 dark:bg-[#0F1419] px-3 py-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
            Phân bổ tổng token LLM
          </p>
          <div className="flex h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-[#222E42]">
            <div
              className="h-full"
              style={{
                width: `${tokenShareProfile}%`,
                background: '#0F766E',
              }}
              title={`cv_profile ${tokenShareProfile.toFixed(1)}%`}
            />
            <div
              className="h-full flex-1"
              style={{ background: '#14B8A6' }}
              title={`cv_depth ${(100 - tokenShareProfile).toFixed(1)}%`}
            />
          </div>
          <div className="flex justify-between text-[10px] tabular-nums text-slate-600 dark:text-slate-300 mt-1.5">
            <span>
              {operationLabel('cv_profile')}: {tokenShareProfile.toFixed(1)}%
            </span>
            <span>
              {operationLabel('cv_depth')}: {(100 - tokenShareProfile).toFixed(1)}%
            </span>
          </div>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-[#222E42]">
              <th className="py-2 pr-2 font-semibold">Chỉ số</th>
              <th className="py-2 px-2 font-semibold text-right">cv_profile</th>
              <th className="py-2 px-2 font-semibold text-right">cv_depth</th>
              <th className="py-2 pl-2 font-semibold text-right">Profile / Depth</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#222E42]">
            {rows.map((row) => (
              <tr key={row.id} className="text-slate-700 dark:text-slate-200">
                <td className="py-2 pr-2">{row.label}</td>
                <td className="py-2 px-2 text-right tabular-nums whitespace-nowrap">
                  {row.profileValue != null
                    ? formatComparisonMetricValue(row.kind, row.profileValue)
                    : '—'}
                </td>
                <td className="py-2 px-2 text-right tabular-nums whitespace-nowrap">
                  {row.depthValue != null
                    ? formatComparisonMetricValue(row.kind, row.depthValue)
                    : '—'}
                </td>
                <td className="py-2 pl-2 text-right tabular-nums text-slate-500 dark:text-slate-400">
                  {formatProfileDepthRatio(
                    row.profileValue,
                    row.depthValue,
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function formatProfileDepthRatio(
  profile: number | null,
  depth: number | null,
): string {
  if (profile == null || depth == null) return '—'
  if (profile <= 0 && depth <= 0) return '—'
  if (depth <= 0) return '∞'
  if (profile <= 0) return '0×'
  const ratio = profile / depth
  return `${ratio.toFixed(2)}×`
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

function formatOptionalDurationMs(ms: number | null): string {
  if (ms == null) return '—'
  return formatDurationMs(ms)
}

function DetailTable({ items }: { items: GeminiUsageItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-[#0F1419] text-slate-600 dark:text-slate-400">
          <tr>
            <th className="px-4 py-2 font-semibold">File</th>
            <th className="px-4 py-2 font-semibold">Trạng thái</th>
            <th className="px-4 py-2 font-semibold">Các bước</th>
            <th className="px-4 py-2 font-semibold text-right">Parse</th>
            <th className="px-4 py-2 font-semibold text-right">LLM profile</th>
            <th className="px-4 py-2 font-semibold text-right">LLM depth</th>
            <th className="px-4 py-2 font-semibold text-right">Lưu</th>
            <th className="px-4 py-2 font-semibold text-right">Token</th>
            <th className="px-4 py-2 font-semibold text-right">Chi phí</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-[#222E42]">
          {items.map((item) => (
            <tr
              key={item.cv_file_id}
              className="text-slate-700 dark:text-slate-200"
            >
              <td
                className="px-4 py-2 max-w-[200px] truncate"
                title={item.file_name}
              >
                {item.file_name}
              </td>
              <td className="px-4 py-2">{item.processing_status}</td>
              <td className="px-4 py-2">
                {item.calls.map((c) => c.operation).join(', ')}
              </td>
              <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                {formatDurationMs(item.timing.parse_ms)}
              </td>
              <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                {formatOptionalDurationMs(
                  itemCallDurationMs(item, 'cv_profile'),
                )}
              </td>
              <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                {formatOptionalDurationMs(
                  itemCallDurationMs(item, 'cv_depth'),
                )}
              </td>
              <td className="px-4 py-2 text-right tabular-nums whitespace-nowrap">
                {formatDurationMs(item.timing.persist_ms)}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">
                {formatTokens(item.totals.total_tokens)}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">
                {formatUsd(item.totals.estimated_cost_usd)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}