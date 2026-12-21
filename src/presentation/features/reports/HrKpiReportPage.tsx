// Trang báo cáo KPI tuyển dụng theo tháng và theo từng HR (HR Manager).
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/shared/queryKeys'
import {
  getHrKpiReport,
  type HrKpiActivityMetrics,
  type HrKpiOutcomeMetrics,
  type HrKpiReport,
  type HrKpiRow,
} from '@/infrastructure/services/hrmAnalyticsApi'

function currentMonthString(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  let text = String(value)
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function exportKpiToExcel(report: HrKpiReport, rows: HrKpiRow[]): void {
  const headers = [
    'Tháng',
    'HR',
    'Email',
    'Số CV đã sàng lọc',
    'Số ứng viên đã liên hệ',
    'Số lịch phỏng vấn đã điều phối',
    'Số đánh giá phỏng vấn đã hoàn thành',
    'Số ứng viên đạt vòng phỏng vấn',
    'Số ứng viên nhận Offer',
    'Số ứng viên chấp nhận Offer',
    'Số ứng viên chính thức được tuyển dụng',
    'Tỷ lệ đạt PV (%)',
    'Tỷ lệ nhận Offer (%)',
  ]

  const lines = [headers.map(escapeCsvCell).join(',')]

  const formatRow = (
    name: string,
    email: string,
    summary: HrKpiReport['summary'],
  ) =>
    [
      report.month,
      name,
      email,
      summary.activity.cv_screened,
      summary.activity.candidates_contacted,
      summary.activity.interviews_scheduled,
      summary.activity.interviews_evaluated,
      summary.outcome.interview_passed,
      summary.outcome.offers_sent,
      summary.outcome.offers_accepted,
      summary.outcome.hired,
      summary.rates.interview_pass_rate ?? '',
      summary.rates.offer_accept_rate ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')

  lines.push(formatRow('Tổng hợp', '', report.summary))
  for (const row of rows) {
    lines.push(formatRow(row.fullname, row.email, row))
  }

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `bao-cao-kpi-${report.month}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const ACTIVITY_ITEMS: ReadonlyArray<{
  key: keyof HrKpiActivityMetrics
  label: string
  accent: string
  cardCls: string
}> = [
  {
    key: 'cv_screened',
    label: 'Số CV đã sàng lọc',
    accent: 'text-sky-600 dark:text-sky-400',
    cardCls: 'border-sky-500/20 bg-sky-500/[0.08] dark:border-sky-500/30 dark:bg-sky-500/15',
  },
  {
    key: 'candidates_contacted',
    label: 'Số ứng viên đã liên hệ',
    accent: 'text-indigo-600 dark:text-indigo-400',
    cardCls: 'border-indigo-500/20 bg-indigo-500/[0.08] dark:border-indigo-500/30 dark:bg-indigo-500/15',
  },
  {
    key: 'interviews_scheduled',
    label: 'Số lịch phỏng vấn đã điều phối',
    accent: 'text-amber-600 dark:text-amber-400',
    cardCls: 'border-amber-500/20 bg-amber-500/[0.08] dark:border-amber-500/30 dark:bg-amber-500/15',
  },
  {
    key: 'interviews_evaluated',
    label: 'Số đánh giá phỏng vấn đã hoàn thành',
    accent: 'text-teal-600 dark:text-teal-400',
    cardCls: 'border-teal-500/20 bg-teal-500/[0.08] dark:border-teal-500/30 dark:bg-teal-500/15',
  },
]

const OUTCOME_ITEMS: ReadonlyArray<{
  key: keyof HrKpiOutcomeMetrics
  label: string
  accent: string
  cardCls: string
}> = [
  {
    key: 'interview_passed',
    label: 'Số ứng viên đạt vòng phỏng vấn',
    accent: 'text-emerald-600 dark:text-emerald-400',
    cardCls: 'border-emerald-500/20 bg-emerald-500/[0.08] dark:border-emerald-500/30 dark:bg-emerald-500/15',
  },
  {
    key: 'offers_sent',
    label: 'Số ứng viên nhận Offer',
    accent: 'text-blue-600 dark:text-blue-400',
    cardCls: 'border-blue-500/20 bg-blue-500/[0.08] dark:border-blue-500/30 dark:bg-blue-500/15',
  },
  {
    key: 'offers_accepted',
    label: 'Số ứng viên chấp nhận Offer',
    accent: 'text-violet-600 dark:text-violet-400',
    cardCls: 'border-violet-500/20 bg-violet-500/[0.08] dark:border-violet-500/30 dark:bg-violet-500/15',
  },
  {
    key: 'hired',
    label: 'Số ứng viên chính thức được tuyển dụng',
    accent: 'text-rose-600 dark:text-rose-400',
    cardCls: 'border-rose-500/20 bg-rose-500/[0.08] dark:border-rose-500/30 dark:bg-rose-500/15',
  },
]

export default function HrKpiReportPage() {
  const [month, setMonth] = useState<string>(currentMonthString)
  const [selectedHrId, setSelectedHrId] = useState<string>('')
  const [searchTerm, setSearchTerm] = useState<string>('')

  const reportQuery = useQuery({
    queryKey: queryKeys.reports.hrKpi(month, selectedHrId),
    queryFn: ({ signal }) =>
      getHrKpiReport(month, selectedHrId || undefined, signal),
    staleTime: 30_000,
  })

  const data = reportQuery.data
  const hrOptions = data?.hr_options ?? []
  const selectedHr = useMemo(
    () => hrOptions.find((h) => h.id === selectedHrId) || null,
    [hrOptions, selectedHrId],
  )

  const filteredByHr = useMemo(() => {
    const rows = data?.by_hr ?? []
    const q = searchTerm.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (row) =>
        row.fullname.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q),
    )
  }, [data?.by_hr, searchTerm])

  return (
    <main className="ws-page font-sans space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Báo cáo KPI tuyển dụng
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tháng {month} ·{' '}
            {selectedHr ? selectedHr.fullname : 'Tổng hợp tất cả HR'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>Tháng</span>
            <input
              aria-label="Chọn tháng"
              type="month"
              value={month}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value)
              }}
              className="bg-transparent text-xs font-semibold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
            />
          </label>

          <select
            aria-label="Chọn HR"
            value={selectedHrId}
            onChange={(e) => setSelectedHrId(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-emerald-600 focus:outline-none cursor-pointer min-w-[190px]"
          >
            <option value="">Tất cả HR</option>
            {hrOptions.map((hr) => (
              <option key={hr.id} value={hr.id}>
                {hr.fullname}
                {!hr.is_active ? ' (Ngưng hoạt động)' : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={reportQuery.isFetching}
            onClick={() => void reportQuery.refetch()}
            className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1C2538] transition cursor-pointer disabled:opacity-50"
          >
            {reportQuery.isFetching ? 'Đang tải...' : '↻ Làm mới'}
          </button>
        </div>
      </div>

      {reportQuery.isLoading ? (
        <div
          role="status"
          className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-12 text-center text-xs text-slate-500 dark:text-slate-400"
        >
          Đang tải báo cáo KPI...
        </div>
      ) : reportQuery.isError ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-6 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <span>Không thể tải dữ liệu báo cáo KPI.</span>
          <button
            type="button"
            onClick={() => void reportQuery.refetch()}
            className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700 transition cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : data ? (
        <>
          {/* Nhóm 1: KPI hoạt động (Activity-based) */}
          <section aria-labelledby="kpi-activity-heading" className="space-y-3">
            <h2
              id="kpi-activity-heading"
              className="text-sm font-bold text-slate-900 dark:text-white"
            >
              Nhóm 1: KPI hoạt động (Activity-based)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ACTIVITY_ITEMS.map((item) => (
                <div
                  key={item.key}
                  className={`rounded-2xl border p-4 shadow-xs ${item.cardCls}`}
                >
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {item.label}
                  </p>
                  <p
                    className={`mt-2 text-2xl font-extrabold tabular-nums ${item.accent}`}
                  >
                    {data.summary.activity[item.key]}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Nhóm 2: KPI kết quả tuyển dụng (Outcome-based) */}
          <section aria-labelledby="kpi-outcome-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="kpi-outcome-heading"
                className="text-sm font-bold text-slate-900 dark:text-white"
              >
                Nhóm 2: KPI kết quả tuyển dụng (Outcome-based)
              </h2>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {data.summary.rates.interview_pass_rate !== null && (
                  <span className="rounded-full border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    Tỷ lệ đạt PV: {data.summary.rates.interview_pass_rate}%
                  </span>
                )}
                {data.summary.rates.offer_accept_rate !== null && (
                  <span className="rounded-full border border-violet-200 dark:border-violet-800/60 bg-violet-50 dark:bg-violet-950/30 px-2.5 py-0.5 font-semibold text-violet-700 dark:text-violet-300">
                    Tỷ lệ nhận Offer: {data.summary.rates.offer_accept_rate}%
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {OUTCOME_ITEMS.map((item) => (
                <div
                  key={item.key}
                  className={`rounded-2xl border p-4 shadow-xs ${item.cardCls}`}
                >
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {item.label}
                  </p>
                  <p
                    className={`mt-2 text-2xl font-extrabold tabular-nums ${item.accent}`}
                  >
                    {data.summary.outcome[item.key]}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Breakdown table by HR */}
          <section className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100 dark:border-[#1E2638]">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Chi tiết theo HR
                </h2>
                {selectedHrId && (
                  <button
                    type="button"
                    onClick={() => setSelectedHrId('')}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Xem tất cả HR
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  aria-label="Tìm kiếm HR"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm HR..."
                  className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50/60 dark:bg-[#0E1522] px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none min-w-[180px]"
                />
                <button
                  type="button"
                  onClick={() => exportKpiToExcel(data, filteredByHr)}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                >
                  Xuất Excel
                </button>
              </div>
            </div>

            {data.by_hr.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Chưa có dữ liệu HR trong hệ thống.
              </div>
            ) : filteredByHr.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Không tìm thấy HR phù hợp.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#222E42] bg-slate-50/70 dark:bg-[#0E1522] text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      <th className="py-3 px-4">HR</th>
                      <th className="py-3 px-3 text-right">CV sàng lọc</th>
                      <th className="py-3 px-3 text-right">Đã liên hệ</th>
                      <th className="py-3 px-3 text-right">Lịch PV</th>
                      <th className="py-3 px-3 text-right">Đánh giá PV</th>
                      <th className="py-3 px-3 text-right">Đạt PV</th>
                      <th className="py-3 px-3 text-right">Nhận Offer</th>
                      <th className="py-3 px-3 text-right">Chấp nhận Offer</th>
                      <th className="py-3 px-4 text-right">Đã tuyển</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1E2638]">
                    {filteredByHr.map((row) => (
                      <tr
                        key={row.hr_id}
                        onClick={() => setSelectedHrId(row.hr_id)}
                        className="hover:bg-emerald-50/30 dark:hover:bg-[#161F30] cursor-pointer transition"
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {row.fullname}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {row.email}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {row.activity.cv_screened}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {row.activity.candidates_contacted}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {row.activity.interviews_scheduled}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {row.activity.interviews_evaluated}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                          {row.outcome.interview_passed}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {row.outcome.offers_sent}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {row.outcome.offers_accepted}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
                          {row.outcome.hired}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </main>
  )
}
