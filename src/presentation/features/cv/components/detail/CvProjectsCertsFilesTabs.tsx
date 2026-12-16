import { toast } from 'sonner'
import type { CVDetail } from '@/domain/models/CV'
import {
  CREDIBILITY_TIER_LABELS,
  PROCESSING_STATUS_LABELS,
  PROCESSING_STYLES,
  formatDate,
  formatDateTime,
  formatFileSize,
  formatMonthsDuration,
  labelOf,
  resolveCvFileUrl,
} from '../../cvHelpers'
import {
  Card,
  DateRange,
  DepthEvaluationBlock,
  Empty,
  EnrichmentTagsRow,
  ExtLink,
  TextBlock,
} from './CvDetailPrimitives'

export function CvProjectsTab({
  projects,
  expandedProjectIds,
  onToggleProject,
}: {
  projects: NonNullable<CVDetail['projects']>
  expandedProjectIds: Set<string>
  onToggleProject: (id: string) => void
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-2.5">
      {projects.length ? (
        projects.map((p) => {
          const isExpanded = expandedProjectIds.has(p.id)
          const hasDetails = Boolean(
            p.description ||
              p.responsibilities ||
              p.achievements ||
              p.skills_canonical?.length ||
              p.domains?.length ||
              p.technical_focus?.length ||
              p.depth_evaluation ||
              p.project_url ||
              p.github_url,
          )
          return (
            <div
              key={p.id}
              className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs overflow-hidden"
            >
              <button
                type="button"
                onClick={() => hasDetails && onToggleProject(p.id)}
                aria-expanded={hasDetails ? isExpanded : undefined}
                className={`w-full text-left px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 transition ${
                  hasDetails
                    ? 'cursor-pointer hover:bg-slate-50/80 dark:hover:bg-[#172033]'
                    : 'cursor-default'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {p.name || 'Dự án'}
                  </h4>
                  {(p.role || p.team_size || p.has_public_repo) && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {p.role && (
                        <span className="rounded-md bg-slate-100 dark:bg-[#1E293B] px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          {p.role}
                        </span>
                      )}
                      {p.team_size ? (
                        <span className="rounded-md bg-slate-100 dark:bg-[#1E293B] px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          Team {p.team_size} người
                        </span>
                      ) : null}
                      {p.has_public_repo && (
                        <span className="rounded-md border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Public Repo
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <DateRange start={p.start_date} end={p.end_date} />
                  {formatMonthsDuration(p.duration_months) && (
                    <span className="whitespace-nowrap rounded-lg bg-slate-100 dark:bg-[#1C2638] px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {formatMonthsDuration(p.duration_months)}
                    </span>
                  )}
                  {hasDetails && (
                    <svg
                      className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                      />
                    </svg>
                  )}
                </div>
              </button>
              {hasDetails && isExpanded && (
                <div className="space-y-3 border-t border-slate-100 dark:border-[#1E2638] px-5 py-4">
                  <TextBlock label="Mô tả" text={p.description} />
                  <TextBlock label="Trách nhiệm" text={p.responsibilities} />
                  <TextBlock label="Thành tích" text={p.achievements} />
                  <EnrichmentTagsRow
                    skills={p.skills_canonical}
                    domains={p.domains}
                    technicalFocus={p.technical_focus}
                  />
                  <DepthEvaluationBlock depth={p.depth_evaluation} />
                  {(p.project_url || p.github_url) && (
                    <div className="flex items-center gap-4 border-t border-slate-100 dark:border-[#222E42] pt-2 text-xs">
                      {p.project_url && (
                        <ExtLink href={p.project_url}>Xem dự án</ExtLink>
                      )}
                      {p.github_url && (
                        <ExtLink href={p.github_url}>GitHub</ExtLink>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })
      ) : (
        <Empty>Chưa ghi nhận dự án cụ thể.</Empty>
      )}
    </div>
  )
}

export function CvCertificatesTab({
  certificates,
}: {
  certificates: NonNullable<CVDetail['certificates']>
}) {
  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
      {certificates.length ? (
        certificates.map((c) => {
          const expired = c.expiration_date
            ? new Date(c.expiration_date) < new Date()
            : false
          return (
            <Card key={c.id} className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {c.name || 'Chứng chỉ'}
                  </h4>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {c.issuing_organization || 'Chưa rõ tổ chức cấp'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {c.credibility_tier && (
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        c.credibility_tier === 'industry_recognized'
                          ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : c.credibility_tier === 'course_completion'
                            ? 'border-sky-200 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {labelOf(CREDIBILITY_TIER_LABELS, c.credibility_tier)}
                    </span>
                  )}
                  {c.expiration_date && (
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${expired ? 'border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300' : 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'}`}
                    >
                      {expired ? 'Hết hạn' : 'Còn hiệu lực'}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                {c.issue_date && (
                  <span>
                    Ngày cấp:{' '}
                    <b className="text-slate-700 dark:text-slate-200">
                      {formatDate(c.issue_date)}
                    </b>
                  </span>
                )}
                {c.expiration_date && (
                  <span>
                    Hết hạn:{' '}
                    <b className="text-slate-700 dark:text-slate-200">
                      {formatDate(c.expiration_date)}
                    </b>
                  </span>
                )}
                {c.credential_id && (
                  <span>
                    Mã:{' '}
                    <b className="font-mono text-slate-700 dark:text-slate-200">
                      {c.credential_id}
                    </b>
                  </span>
                )}
              </div>
              {c.description && (
                <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {c.description}
                </p>
              )}
              {c.credential_url && (
                <div className="border-t border-slate-100 dark:border-[#222E42] pt-2 text-xs">
                  <ExtLink href={c.credential_url}>Xác minh chứng chỉ</ExtLink>
                </div>
              )}
            </Card>
          )
        })
      ) : (
        <div className="md:col-span-2">
          <Empty>Chưa có thông tin chứng chỉ.</Empty>
        </div>
      )}
    </div>
  )
}

export function CvFilesTab({
  cvId,
  files,
  onPreviewFile,
  onDownloadFile,
}: {
  cvId: string
  files: NonNullable<CVDetail['files']>
  onPreviewFile: (file: {
    name: string
    url: string
    size?: number
    cvId: string
  }) => void
  onDownloadFile: (cvId: string) => Promise<Blob>
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-3">
      {files.length ? (
        files.map((f) => {
          const fileUrl = resolveCvFileUrl(f.file_path, cvId)
          return (
            <div
              key={f.id}
              onClick={() =>
                onPreviewFile({
                  name: f.file_name,
                  url: fileUrl,
                  size: f.file_size,
                  cvId,
                })
              }
              className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] p-4 shadow-xs hover:border-emerald-500 dark:hover:border-emerald-500 transition cursor-pointer"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[11px] font-bold uppercase text-rose-600 dark:text-rose-400 ring-1 ring-rose-200/50 dark:ring-rose-800/40 group-hover:bg-rose-100 dark:group-hover:bg-rose-900/60 transition">
                  {f.file_type || 'PDF'}
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition">
                    {f.file_name}
                    {f.is_primary && (
                      <span className="rounded-full bg-amber-100 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                        Chính
                      </span>
                    )}
                  </p>
                  <p
                    className="truncate text-[11px] text-slate-400 dark:text-slate-500"
                    title={f.file_path}
                  >
                    {[
                      formatFileSize(f.file_size),
                      formatDateTime(f.created_at),
                      f.file_path,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>

              <div
                className="flex items-center gap-2 shrink-0 self-end sm:self-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PROCESSING_STYLES[f.processing_status] ?? 'border-slate-200 dark:border-[#2E3C54] bg-slate-50 dark:bg-[#1E293B] text-slate-600 dark:text-slate-300'}`}
                >
                  {labelOf(PROCESSING_STATUS_LABELS, f.processing_status)}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    onPreviewFile({
                      name: f.file_name,
                      url: fileUrl,
                      size: f.file_size,
                      cvId,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2E3C54] bg-slate-50 dark:bg-[#1C2638] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-300 dark:hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer"
                  title="Xem trước tệp này"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  Xem
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      toast.info('Đang tải tệp...')
                      const blob = await onDownloadFile(cvId)
                      const blobUrl = URL.createObjectURL(blob)
                      const a = document.createElement('a')
                      a.href = blobUrl
                      a.download = f.file_name || 'cv-document'
                      document.body.appendChild(a)
                      a.click()
                      document.body.removeChild(a)
                      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
                      toast.success('Tải tệp thành công!')
                    } catch {
                      toast.error('Không thể tải tệp CV từ máy chủ.')
                    }
                  }}
                  className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#2E3C54] bg-white dark:bg-[#1C2638] p-1 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#253248] hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                  title="Tải tệp này về máy"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                    />
                  </svg>
                </button>
              </div>
            </div>
          )
        })
      ) : (
        <Empty>Không có file đính kèm.</Empty>
      )}
    </div>
  )
}
