// Tab dự án, chứng chỉ và tệp đính kèm trong chi tiết CV.
import { useEffect, useMemo, useState } from 'react'
import { CVFileViewerPanel } from '../CVFileViewerPanel'
import type { CVDetail } from '@/domain/models/CV'
import {
  CREDIBILITY_TIER_LABELS,
  formatDate,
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
  variant = 'page',
}: {
  certificates: NonNullable<CVDetail['certificates']>
  variant?: 'page' | 'embedded'
}) {
  const rootClass =
    variant === 'embedded'
      ? 'grid grid-cols-1 gap-3 sm:grid-cols-2'
      : 'mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2'

  return (
    <div className={rootClass}>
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
      ) : variant === 'embedded' ? (
        <p className="text-xs italic text-slate-400 dark:text-slate-500 sm:col-span-2">
          Chưa có thông tin chứng chỉ.
        </p>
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
}: {
  cvId: string
  files: NonNullable<CVDetail['files']>
}) {
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null)

  useEffect(() => {
    if (!files.length) {
      setSelectedFileId(null)
      return
    }
    const primary = files.find((f) => f.is_primary) ?? files[0]
    setSelectedFileId((prev) =>
      prev && files.some((f) => f.id === prev) ? prev : primary.id,
    )
  }, [files, cvId])

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) ?? null,
    [files, selectedFileId],
  )

  const selectedFileUrl = selectedFile
    ? resolveCvFileUrl(selectedFile.file_path, cvId)
    : ''

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {files.length ? (
        <>
          {files.length > 1 ? (
            <div className="flex shrink-0 flex-wrap gap-2">
              {files.map((f) => {
                const isActive = f.id === selectedFileId
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFileId(f.id)}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-xl border px-3 py-1.5 text-left text-xs font-semibold transition cursor-pointer ${
                      isActive
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500/30 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-[#2E3C54] dark:bg-[#131926] dark:text-slate-200 dark:hover:border-[#3D4F6C]'
                    }`}
                    title={f.file_name}
                  >
                    <span className="truncate">{f.file_name}</span>
                    {f.is_primary ? (
                      <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Chính
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          ) : null}

          {selectedFile ? (
            <CVFileViewerPanel
              active
              cvId={cvId}
              fileName={selectedFile.file_name}
              fileUrl={selectedFileUrl}
              fileSize={selectedFile.file_size}
              className="min-h-0 flex-1"
            />
          ) : null}
        </>
      ) : (
        <Empty>Không có file đính kèm.</Empty>
      )}
    </div>
  )
}
