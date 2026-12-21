// Modal so sánh chi tiết dữ liệu trích xuất AI và ground truth của từng CV.
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/shared/queryKeys'
import { getCvExtractionAccuracy } from '@/infrastructure/services/extractionAccuracyApi'
import {
  accuracyHeatClass,
  formatAccuracyPct,
  formatScalarValue,
} from './extractionAccuracyModel'

interface CvExtractionAccuracyDetailModalProps {
  cvId: string | null
  monthsTolerance: number
  onClose: () => void
}

export function CvExtractionAccuracyDetailModal({
  cvId,
  monthsTolerance,
  onClose,
}: CvExtractionAccuracyDetailModalProps) {
  const query = useQuery({
    queryKey: queryKeys.extractionAccuracy.cv(cvId ?? '', monthsTolerance),
    queryFn: ({ signal }) =>
      getCvExtractionAccuracy(
        cvId!,
        { months_tolerance: monthsTolerance },
        signal,
      ),
    enabled: Boolean(cvId),
    staleTime: 30_000,
  })

  if (!cvId) return null

  const report = query.data

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="extraction-accuracy-detail-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/50 cursor-default"
        aria-label="Đóng"
        onClick={onClose}
      />
      <div className="relative w-full sm:max-w-3xl max-h-[92vh] overflow-hidden rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xl flex flex-col">
        <header className="flex items-start justify-between gap-3 px-4 py-3 border-b border-slate-100 dark:border-[#222E42] shrink-0">
          <div>
            <h2
              id="extraction-accuracy-detail-title"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Chi tiết độ chính xác extract
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
              CV {cvId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1C2538] text-sm cursor-pointer"
          >
            ✕
          </button>
        </header>

        <div className="overflow-y-auto p-4 space-y-4 text-xs">
          {query.isLoading ? (
            <p className="text-slate-500 py-8 text-center" role="status">
              Đang tải báo cáo CV...
            </p>
          ) : query.isError ? (
            <p className="text-rose-600 dark:text-rose-300 py-4" role="alert">
              Không tải được báo cáo. Thử lại sau.
            </p>
          ) : report && !report.has_baseline ? (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 p-4 text-amber-900 dark:text-amber-100">
              <p className="font-semibold">Chưa có baseline extract</p>
              <p className="mt-1 opacity-90">
                {report.message ||
                  'CV chưa có snapshot extract ban đầu. Upload lại sau migration hoặc chờ extract hoàn tất.'}
              </p>
            </div>
          ) : report ? (
            <>
              {report.overall ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div
                    className={`rounded-xl px-3 py-2 ${accuracyHeatClass(report.overall.field_accuracy)}`}
                  >
                    <p className="text-[10px] uppercase tracking-wide opacity-80">
                      Field accuracy
                    </p>
                    <p className="text-lg font-bold tabular-nums mt-0.5">
                      {formatAccuracyPct(report.overall.field_accuracy)}
                    </p>
                  </div>
                  <div
                    className={`rounded-xl px-3 py-2 ${accuracyHeatClass(report.overall.macro_entity_f1)}`}
                  >
                    <p className="text-[10px] uppercase tracking-wide opacity-80">
                      Macro entity F1
                    </p>
                    <p className="text-lg font-bold tabular-nums mt-0.5">
                      {formatAccuracyPct(report.overall.macro_entity_f1)}
                    </p>
                  </div>
                  <div className="rounded-xl px-3 py-2 bg-slate-100 dark:bg-[#1C2538]">
                    <p className="text-[10px] uppercase tracking-wide opacity-80">
                      So sánh
                    </p>
                    <p className="text-lg font-bold tabular-nums mt-0.5">
                      {report.overall.fields_matched}/
                      {report.overall.fields_compared}
                    </p>
                  </div>
                  <div className="rounded-xl px-3 py-2 bg-slate-100 dark:bg-[#1C2538]">
                    <p className="text-[10px] uppercase tracking-wide opacity-80">
                      Dung sai tháng
                    </p>
                    <p className="text-lg font-bold tabular-nums mt-0.5">
                      {report.months_tolerance ?? monthsTolerance}
                    </p>
                  </div>
                </div>
              ) : null}

              {report.field_groups?.identity_contact ? (
                <FieldGroupTable
                  title={report.field_groups.identity_contact.label}
                  fields={report.field_groups.identity_contact.fields}
                />
              ) : null}

              {report.field_groups?.experience_time ? (
                <>
                  <FieldGroupTable
                    title={report.field_groups.experience_time.label}
                    fields={report.field_groups.experience_time.fields}
                  />
                  {report.field_groups.experience_time.work_experiences?.map(
                    (we) => (
                      <FieldGroupTable
                        key={we.entity}
                        title={`Kinh nghiệm: ${we.entity}`}
                        fields={we.field_stats}
                      />
                    ),
                  )}
                </>
              ) : null}

              {report.field_groups?.skills_education_cert_lang
                ?.list_set_metrics ? (
                <ListMetricsSection
                  title={
                    report.field_groups.skills_education_cert_lang.label
                  }
                  metrics={
                    report.field_groups.skills_education_cert_lang
                      .list_set_metrics
                  }
                />
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function FieldGroupTable({
  title,
  fields,
}: {
  title: string
  fields: {
    label: string
    match: boolean
    predicted: unknown
    reference: unknown
    exact_match?: boolean
    tolerance_match?: boolean
  }[]
}) {
  if (!fields.length) return null
  return (
    <section className="rounded-xl border border-slate-200/80 dark:border-[#222E42] overflow-hidden">
      <h3 className="px-3 py-2 text-[11px] font-semibold bg-slate-50 dark:bg-[#0F1419] text-slate-800 dark:text-slate-200">
        {title}
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-3 py-1.5 font-medium">Trường</th>
              <th className="px-3 py-1.5 font-medium">AI</th>
              <th className="px-3 py-1.5 font-medium">Ground truth</th>
              <th className="px-3 py-1.5 font-medium">Khớp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#222E42]">
            {fields.map((row) => (
              <tr key={row.label} className="text-slate-700 dark:text-slate-200">
                <td className="px-3 py-2 font-medium whitespace-nowrap">
                  {row.label}
                </td>
                <td className="px-3 py-2 max-w-[140px] truncate" title={formatScalarValue(row.predicted)}>
                  {formatScalarValue(row.predicted)}
                </td>
                <td className="px-3 py-2 max-w-[140px] truncate" title={formatScalarValue(row.reference)}>
                  {formatScalarValue(row.reference)}
                </td>
                <td className="px-3 py-2">
                  {row.match ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      ✓
                    </span>
                  ) : (
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      ✗
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function ListMetricsSection({
  title,
  metrics,
}: {
  title: string
  metrics: Record<
    string,
    {
      label: string
      precision: number | null
      recall: number | null
      f1: number | null
      spurious_rate: number | null
      spurious_items: string[]
      missed_items: string[]
    }
  >
}) {
  const entries = Object.values(metrics)
  if (!entries.length) return null
  return (
    <section className="rounded-xl border border-slate-200/80 dark:border-[#222E42] overflow-hidden">
      <h3 className="px-3 py-2 text-[11px] font-semibold bg-slate-50 dark:bg-[#0F1419] text-slate-800 dark:text-slate-200">
        {title}
      </h3>
      <ListItemTable entries={entries} />
    </section>
  )
}

function ListItemTable({
  entries,
}: {
  entries: {
    label: string
    precision: number | null
    recall: number | null
    f1: number | null
    spurious_rate: number | null
    spurious_items: string[]
    missed_items: string[]
  }[]
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="text-slate-500 dark:text-slate-400">
          <tr>
            <th className="px-3 py-1.5">Nhóm</th>
            <th className="px-3 py-1.5 text-right">P</th>
            <th className="px-3 py-1.5 text-right">R</th>
            <th className="px-3 py-1.5 text-right">F1</th>
            <th className="px-3 py-1.5 text-right">Spurious</th>
            <th className="px-3 py-1.5">Thiếu / thừa</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-[#222E42]">
          {entries.map((row) => (
            <tr key={row.label}>
              <td className="px-3 py-2 font-medium">{row.label}</td>
              <td className="px-3 py-2 text-right tabular-nums">
                {formatAccuracyPct(row.precision)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {formatAccuracyPct(row.recall)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {formatAccuracyPct(row.f1)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {formatAccuracyPct(row.spurious_rate)}
              </td>
              <td className="px-3 py-2 text-[10px] text-slate-500 max-w-[200px]">
                {row.missed_items.length > 0 ? (
                  <span title={row.missed_items.join(', ')}>
                    Thiếu: {row.missed_items.slice(0, 3).join(', ')}
                    {row.missed_items.length > 3 ? '…' : ''}
                  </span>
                ) : null}
                {row.spurious_items.length > 0 ? (
                  <span
                    className="block mt-0.5"
                    title={row.spurious_items.join(', ')}
                  >
                    Thừa: {row.spurious_items.slice(0, 3).join(', ')}
                    {row.spurious_items.length > 3 ? '…' : ''}
                  </span>
                ) : null}
                {!row.missed_items.length && !row.spurious_items.length
                  ? '—'
                  : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}