import { useEffect, useState, type ReactNode } from 'react'
import { type CVDetail, type SkillDetail } from '@/domain/models/CV'
import {
  EMPLOYMENT_TYPE_LABELS,
  GENDER_LABELS,
  PROCESSING_STATUS_LABELS,
  PROCESSING_STYLES,
  PROFICIENCY_LABELS,
  STATUS_LABELS,
  STATUS_STYLES,
  formatDate,
  formatDateTime,
  formatFileSize,
  formatMoney,
  formatMonth,
  formatYears,
  getInitials,
  labelOf,
  resolveCvFileUrl,
  toNumber,
} from '../cvHelpers'
import CVFileViewerModal from './CVFileViewerModal'

interface CVDetailModalProps {
  cv: CVDetail | null
  isOpen: boolean
  onClose: () => void
}

type TabKey =
  | 'overview'
  | 'experience'
  | 'education'
  | 'projects'
  | 'certificates'
  | 'files'

// ── Building blocks ──────────────────────────────────────────────────────────
const Card = ({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) => (
  <div
    className={`rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm dark:border-[#222E42] dark:bg-[#131926] ${className}`}
  >
    {children}
  </div>
)

const CardTitle = ({
  children,
  dot = 'bg-stone-900 dark:bg-emerald-500',
}: {
  children: ReactNode
  dot?: string
}) => (
  <h4 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-900 dark:text-white">
    <span className={`h-2 w-2 rounded-full ${dot}`} />
    {children}
  </h4>
)

const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-2xl border border-dashed border-stone-200 bg-white p-10 text-center text-xs text-stone-400 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400">
    {children}
  </div>
)

const InfoRow = ({ label, value }: { label: string; value?: ReactNode }) => (
  <div className="flex items-start justify-between gap-4 py-2.5">
    <span className="shrink-0 text-xs text-stone-500 dark:text-slate-400">{label}</span>
    <span className="text-right text-xs font-semibold text-stone-900 break-all dark:text-slate-200">
      {value || (
        <span className="font-normal italic text-stone-400 dark:text-slate-500">Chưa cập nhật</span>
      )}
    </span>
  </div>
)

const TextBlock = ({ label, text }: { label: string; text?: string | null }) =>
  text ? (
    <div className="space-y-1">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 dark:text-slate-400">
        {label}
      </p>
      <p className="whitespace-pre-line text-xs leading-relaxed text-stone-600 dark:text-slate-300">
        {text}
      </p>
    </div>
  ) : null

const DateRange = ({
  start,
  end,
  isCurrent,
}: {
  start?: string | null
  end?: string | null
  isCurrent?: boolean
}) => {
  const s = formatMonth(start)
  const e = isCurrent ? 'Hiện tại' : formatMonth(end)
  if (!s && !e) return null
  return (
    <span className="whitespace-nowrap rounded-lg bg-stone-100 px-2 py-1 text-[11px] font-medium text-stone-600 dark:bg-[#1C2638] dark:text-slate-300">
      {s || '…'} – {e || '…'}
    </span>
  )
}

const ExtLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center gap-1 font-semibold text-stone-600 underline decoration-stone-300 underline-offset-2 hover:text-stone-900 hover:decoration-stone-900 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-white dark:hover:decoration-white"
  >
    {children} ↗
  </a>
)

const Icon = ({ d }: { d: string }) => (
  <svg
    className="h-3.5 w-3.5 text-stone-400 dark:text-slate-400"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
  </svg>
)

const SkillPill = ({ skill }: { skill: SkillDetail }) => {
  const years = toNumber(skill.years_of_experience)
  return (
    <span
      title={skill.description || undefined}
      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-sm dark:border-[#222E42] dark:bg-[#101725] dark:text-slate-200"
    >
      {skill.name}
      {years !== null && years > 0 && (
        <span className="rounded-full bg-stone-900 px-1.5 text-[10px] font-bold text-white dark:bg-emerald-600">
          {years}y
        </span>
      )}
    </span>
  )
}

// ── Component ────────────────────────────────────────────────────────────────
export default function CVDetailModal({
  cv,
  isOpen,
  onClose,
}: CVDetailModalProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const [previewFile, setPreviewFile] = useState<{
    name: string
    url: string
    size?: number
  } | null>(null)

  useEffect(() => {
    if (isOpen) setActiveTab('overview')
  }, [isOpen, cv?.id])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !cv) return null

  const { candidate } = cv
  const statusStyle = STATUS_STYLES[cv.status] ?? STATUS_STYLES.draft
  const technicalSkills = cv.skills.filter((s) => s.skill_type !== 'SOFT')
  const softSkills = cv.skills.filter((s) => s.skill_type === 'SOFT')
  const primaryFile = cv.files.find((f) => f.is_primary) ?? cv.files[0]

  const tabs: Array<{ key: TabKey; label: string; count?: number }> = [
    { key: 'overview', label: 'Tổng quan' },
    {
      key: 'experience',
      label: 'Kinh nghiệm',
      count: cv.work_experiences.length,
    },
    { key: 'education', label: 'Học vấn', count: cv.educations.length },
    { key: 'projects', label: 'Dự án', count: cv.projects.length },
    { key: 'certificates', label: 'Chứng chỉ', count: cv.certificates.length },
    { key: 'files', label: 'Tệp CV', count: cv.files.length },
  ]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-3 backdrop-blur-sm animate-in fade-in duration-200 sm:p-6"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-white font-sans shadow-2xl animate-in zoom-in-95 duration-200 dark:border-[#222E42] dark:bg-[#0B0F17] dark:text-slate-100">
        {/* ── Header ── */}
        <div className="relative border-b border-stone-200 bg-gradient-to-b from-stone-50 to-white px-6 pt-5 sm:px-8 dark:border-[#222E42] dark:from-[#131926] dark:to-[#0B0F17]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-stone-800 to-stone-950 text-base font-bold text-white shadow-sm ring-4 ring-white dark:ring-[#1E293B]">
                {getInitials(candidate.full_name)}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="cv-detail-title"
                    className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl dark:text-white"
                  >
                    {candidate.full_name || 'Ứng viên'}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle.badge}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                    />
                    {labelOf(STATUS_LABELS, cv.status)}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PROCESSING_STYLES[cv.processing_status] ?? 'border-stone-200 bg-stone-50 text-stone-600'}`}
                  >
                    AI:{' '}
                    {labelOf(PROCESSING_STATUS_LABELS, cv.processing_status)}
                  </span>
                  {cv.cv_level && (
                    <span
                      title={cv.cv_level.description || undefined}
                      className="inline-flex items-center rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      {cv.cv_level.name}
                    </span>
                  )}
                </div>

                <p className="text-sm font-medium text-stone-600 dark:text-slate-300">
                  {cv.title || 'Chưa cập nhật vị trí ứng tuyển'}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-stone-500 dark:text-slate-400">
                  {candidate.email && (
                    <a
                      href={`mailto:${candidate.email}`}
                      className="inline-flex items-center gap-1.5 hover:text-stone-900 dark:hover:text-white"
                    >
                      <Icon d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      {candidate.email}
                    </a>
                  )}
                  {candidate.phone_number && (
                    <a
                      href={`tel:${candidate.phone_number}`}
                      className="inline-flex items-center gap-1.5 hover:text-stone-900 dark:hover:text-white"
                    >
                      <Icon d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      {candidate.phone_number}
                    </a>
                  )}
                  {candidate.address && (
                    <span className="inline-flex items-center gap-1.5">
                      <Icon d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      {candidate.address}
                    </span>
                  )}
                  {candidate.linked_in_url && (
                    <ExtLink href={candidate.linked_in_url}>LinkedIn</ExtLink>
                  )}
                  {candidate.github_url && (
                    <ExtLink href={candidate.github_url}>GitHub</ExtLink>
                  )}
                  {candidate.portfolio_url && (
                    <ExtLink href={candidate.portfolio_url}>Portfolio</ExtLink>
                  )}
                </div>
              </div>
            </div>

            <button
              id="cv-detail-close-x"
              type="button"
              aria-label="Đóng"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-500 shadow-sm transition hover:bg-stone-100 hover:text-stone-800 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400 dark:hover:bg-[#182235] dark:hover:text-white"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Tabs */}
          <div className="mt-5 flex items-center gap-1 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                id={`cv-detail-tab-${t.key}`}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 pb-3 text-xs font-semibold transition sm:text-sm ${
                  activeTab === t.key
                    ? 'border-emerald-600 text-emerald-600 dark:border-emerald-500 dark:text-emerald-400'
                    : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
                {t.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-bold ${activeTab === t.key ? 'bg-emerald-600 text-white dark:bg-emerald-500' : 'bg-stone-100 text-stone-500 dark:bg-[#1C2638] dark:text-slate-400'}`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Body ── */}
        <div className="flex-1 overflow-y-auto bg-stone-50/40 p-6 sm:p-8 dark:bg-[#0B0F17]">
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <CardTitle>Tóm tắt hồ sơ</CardTitle>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-stone-600">
                    {cv.summary ||
                      'Chưa có thông tin tóm tắt cho ứng viên này.'}
                  </p>
                </Card>

                <Card>
                  <CardTitle>
                    Kỹ năng chuyên môn ({technicalSkills.length})
                  </CardTitle>
                  {technicalSkills.length ? (
                    <div className="flex flex-wrap gap-2">
                      {technicalSkills.map((s) => (
                        <SkillPill key={s.cv_skill_id} skill={s} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-stone-400">
                      Chưa có kỹ năng chuyên môn.
                    </p>
                  )}
                </Card>

                <Card>
                  <CardTitle dot="bg-amber-500">
                    Kỹ năng mềm ({softSkills.length})
                  </CardTitle>
                  {softSkills.length ? (
                    <div className="flex flex-wrap gap-2">
                      {softSkills.map((s) => (
                        <SkillPill key={s.cv_skill_id} skill={s} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-stone-400">
                      Chưa có kỹ năng mềm.
                    </p>
                  )}
                </Card>

                <Card>
                  <CardTitle dot="bg-sky-500">
                    Ngoại ngữ ({cv.languages.length})
                  </CardTitle>
                  {cv.languages.length ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {cv.languages.map((l) => (
                        <div
                          key={l.cv_language_id}
                          className="flex items-center justify-between rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-stone-800">
                              {l.name}
                              {l.code && (
                                <span className="ml-1.5 font-mono text-[10px] uppercase text-stone-400">
                                  {l.code}
                                </span>
                              )}
                            </p>
                            {l.certificate && (
                              <p className="truncate text-[11px] text-stone-500">
                                {l.certificate}
                              </p>
                            )}
                          </div>
                          {l.proficiency && (
                            <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-stone-600 shadow-sm">
                              {labelOf(PROFICIENCY_LABELS, l.proficiency)}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-stone-400">
                      Chưa ghi nhận ngoại ngữ.
                    </p>
                  )}
                </Card>
              </div>

              <div className="space-y-6">
                <Card>
                  <h4 className="mb-1 text-xs font-bold uppercase tracking-wider text-stone-400">
                    Thông tin hồ sơ
                  </h4>
                  <div className="divide-y divide-stone-100">
                    <InfoRow
                      label="Tổng kinh nghiệm"
                      value={formatYears(
                        cv.total_months_of_experience != null
                          ? cv.total_months_of_experience / 12
                          : cv.total_years_of_experience,
                      )}
                    />
                    <InfoRow label="Cấp bậc" value={cv.cv_level?.name} />
                    <InfoRow
                      label="Lương mong muốn"
                      value={formatMoney(cv.expected_salary, cv.currency)}
                    />
                    <InfoRow
                      label="Có thể bắt đầu"
                      value={formatDate(cv.available_from)}
                    />
                    <InfoRow
                      label="Ngày tạo"
                      value={formatDateTime(cv.created_at)}
                    />
                    <InfoRow
                      label="Cập nhật"
                      value={formatDateTime(cv.updated_at)}
                    />
                  </div>
                </Card>

                <Card>
                  <h4 className="mb-1 text-xs font-bold uppercase tracking-wider text-stone-400">
                    Thông tin ứng viên
                  </h4>
                  <div className="divide-y divide-stone-100">
                    <InfoRow label="Họ tên" value={candidate.full_name} />
                    <InfoRow
                      label="Giới tính"
                      value={labelOf(GENDER_LABELS, candidate.gender)}
                    />
                    <InfoRow
                      label="Ngày sinh"
                      value={formatDate(candidate.date_of_birth)}
                    />
                    <InfoRow label="Email" value={candidate.email} />
                    <InfoRow
                      label="Điện thoại"
                      value={candidate.phone_number}
                    />
                    <InfoRow label="Địa chỉ" value={candidate.address} />
                  </div>
                </Card>

                {cv.cv_level?.description && (
                  <Card>
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-400">
                      Mô tả cấp bậc · {cv.cv_level.name}
                    </h4>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-stone-600">
                      {cv.cv_level.description}
                    </p>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* EXPERIENCE */}
          {activeTab === 'experience' && (
            <div className="mx-auto max-w-4xl">
              {cv.work_experiences.length ? (
                <ol className="relative space-y-4 border-l-2 border-stone-200 pl-6">
                  {cv.work_experiences.map((exp) => (
                    <li key={exp.id} className="relative">
                      <span
                        className={`absolute -left-[31px] top-5 h-3 w-3 rounded-full ring-4 ring-stone-50 ${exp.is_current ? 'bg-emerald-500' : 'bg-stone-400'}`}
                      />
                      <Card className="space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-base font-bold text-stone-900">
                              {exp.position || 'Vị trí công việc'}
                            </h4>
                            <p className="mt-0.5 text-xs font-semibold text-stone-600">
                              {exp.company_name || 'Doanh nghiệp'}
                              {exp.location && (
                                <span className="font-normal text-stone-400">
                                  {' '}
                                  · {exp.location}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {exp.employment_type && (
                              <span className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-stone-600">
                                {labelOf(
                                  EMPLOYMENT_TYPE_LABELS,
                                  exp.employment_type,
                                )}
                              </span>
                            )}
                            {exp.is_current && (
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                Đang làm việc
                              </span>
                            )}
                            <DateRange
                              start={exp.start_date}
                              end={exp.end_date}
                              isCurrent={exp.is_current}
                            />
                          </div>
                        </div>
                        {(exp.description ||
                          exp.responsibilities ||
                          exp.achievements) && (
                          <div className="space-y-3 border-t border-stone-100 pt-3">
                            <TextBlock label="Mô tả" text={exp.description} />
                            <TextBlock
                              label="Trách nhiệm"
                              text={exp.responsibilities}
                            />
                            <TextBlock
                              label="Thành tích"
                              text={exp.achievements}
                            />
                          </div>
                        )}
                      </Card>
                    </li>
                  ))}
                </ol>
              ) : (
                <Empty>
                  Chưa có dữ liệu kinh nghiệm làm việc trong CV này.
                </Empty>
              )}
            </div>
          )}

          {/* EDUCATION */}
          {activeTab === 'education' && (
            <div className="mx-auto max-w-4xl space-y-4">
              {cv.educations.length ? (
                cv.educations.map((edu) => {
                  const gpa = toNumber(edu.gpa)
                  return (
                    <Card key={edu.id} className="space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">
                            {edu.institution || 'Cơ sở đào tạo'}
                          </h4>
                          <p className="mt-0.5 text-xs font-medium text-stone-600">
                            {[edu.degree, edu.field_of_study]
                              .filter(Boolean)
                              .join(' · ') || 'Chưa rõ bằng cấp'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {gpa !== null && (
                            <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                              GPA {gpa}
                            </span>
                          )}
                          <DateRange
                            start={edu.start_date}
                            end={edu.end_date}
                          />
                        </div>
                      </div>
                      {edu.description && (
                        <p className="whitespace-pre-line border-t border-stone-100 pt-2 text-xs leading-relaxed text-stone-600">
                          {edu.description}
                        </p>
                      )}
                    </Card>
                  )
                })
              ) : (
                <Empty>Chưa có dữ liệu học vấn.</Empty>
              )}
            </div>
          )}

          {/* PROJECTS */}
          {activeTab === 'projects' && (
            <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
              {cv.projects.length ? (
                cv.projects.map((p) => (
                  <Card key={p.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-stone-900">
                          {p.name || 'Dự án'}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {p.role && (
                            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                              {p.role}
                            </span>
                          )}
                          {p.team_size ? (
                            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                              Team {p.team_size} người
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <DateRange start={p.start_date} end={p.end_date} />
                    </div>
                    <TextBlock label="Mô tả" text={p.description} />
                    <TextBlock label="Trách nhiệm" text={p.responsibilities} />
                    <TextBlock label="Thành tích" text={p.achievements} />
                    {(p.project_url || p.github_url) && (
                      <div className="flex items-center gap-4 border-t border-stone-100 pt-2 text-xs">
                        {p.project_url && (
                          <ExtLink href={p.project_url}>Xem dự án</ExtLink>
                        )}
                        {p.github_url && (
                          <ExtLink href={p.github_url}>GitHub</ExtLink>
                        )}
                      </div>
                    )}
                  </Card>
                ))
              ) : (
                <div className="md:col-span-2">
                  <Empty>Chưa ghi nhận dự án cụ thể.</Empty>
                </div>
              )}
            </div>
          )}

          {/* CERTIFICATES */}
          {activeTab === 'certificates' && (
            <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
              {cv.certificates.length ? (
                cv.certificates.map((c) => {
                  const expired = c.expiration_date
                    ? new Date(c.expiration_date) < new Date()
                    : false
                  return (
                    <Card key={c.id} className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-stone-900">
                            {c.name || 'Chứng chỉ'}
                          </h4>
                          <p className="text-xs font-medium text-stone-600">
                            {c.issuing_organization || 'Chưa rõ tổ chức cấp'}
                          </p>
                        </div>
                        {c.expiration_date && (
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${expired ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}
                          >
                            {expired ? 'Hết hạn' : 'Còn hiệu lực'}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-500">
                        {c.issue_date && (
                          <span>
                            Ngày cấp:{' '}
                            <b className="text-stone-700">
                              {formatDate(c.issue_date)}
                            </b>
                          </span>
                        )}
                        {c.expiration_date && (
                          <span>
                            Hết hạn:{' '}
                            <b className="text-stone-700">
                              {formatDate(c.expiration_date)}
                            </b>
                          </span>
                        )}
                        {c.credential_id && (
                          <span>
                            Mã:{' '}
                            <b className="font-mono text-stone-700">
                              {c.credential_id}
                            </b>
                          </span>
                        )}
                      </div>
                      {c.description && (
                        <p className="whitespace-pre-line text-xs leading-relaxed text-stone-600">
                          {c.description}
                        </p>
                      )}
                      {c.credential_url && (
                        <div className="border-t border-stone-100 pt-2 text-xs">
                          <ExtLink href={c.credential_url}>
                            Xác minh chứng chỉ
                          </ExtLink>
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
          )}

          {/* FILES */}
          {activeTab === 'files' && (
            <div className="mx-auto max-w-4xl space-y-3">
              {cv.files.length ? (
                cv.files.map((f) => {
                  const fileUrl = resolveCvFileUrl(f.file_path)
                  return (
                    <div
                      key={f.id}
                      onClick={() =>
                        setPreviewFile({
                          name: f.file_name,
                          url: fileUrl,
                          size: f.file_size,
                        })
                      }
                      className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm hover:border-blue-400 hover:shadow-md transition cursor-pointer"
                      title="Bấm để xem trước tệp CV"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[11px] font-bold uppercase text-rose-600 ring-1 ring-rose-200/50 group-hover:bg-rose-100 transition">
                          {f.file_type || 'PDF'}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 truncate text-sm font-semibold text-stone-900 group-hover:text-blue-600 transition">
                            {f.file_name}
                            {f.is_primary && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                Chính
                              </span>
                            )}
                          </p>
                          <p
                            className="truncate text-[11px] text-stone-400"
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
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PROCESSING_STYLES[f.processing_status] ?? 'border-stone-200 bg-stone-50 text-stone-600'}`}
                        >
                          {labelOf(
                            PROCESSING_STATUS_LABELS,
                            f.processing_status,
                          )}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            setPreviewFile({
                              name: f.file_name,
                              url: fileUrl,
                              size: f.file_size,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition"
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
                          onClick={() => {
                            if (fileUrl) {
                              window.open(
                                fileUrl,
                                '_blank',
                                'noopener,noreferrer',
                              )
                            }
                          }}
                          className="inline-flex items-center rounded-lg border border-stone-200 bg-white p-1 text-stone-500 hover:bg-stone-50 hover:text-stone-800 transition"
                          title="Mở trong tab mới của trình duyệt"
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
                              d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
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
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center justify-between gap-4 border-t border-stone-200 bg-white px-6 py-4">
          <span className="truncate text-xs font-medium text-stone-400">
            ID: <code className="font-mono text-stone-600">{cv.id}</code>
            {primaryFile && (
              <span className="ml-3 hidden sm:inline">
                · Tệp chính:{' '}
                <button
                  type="button"
                  onClick={() =>
                    setPreviewFile({
                      name: primaryFile.file_name,
                      url: resolveCvFileUrl(primaryFile.file_path),
                      size: primaryFile.file_size,
                    })
                  }
                  className="font-semibold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1"
                  title="Bấm để xem tệp chính"
                >
                  {primaryFile.file_name}
                  <svg
                    className="h-3 w-3 inline"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                    />
                  </svg>
                </button>
              </span>
            )}
          </span>
          <button
            id="cv-detail-close"
            type="button"
            onClick={onClose}
            className="rounded-xl bg-stone-900 px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-stone-800"
          >
            Đóng
          </button>
        </div>
      </div>

      <CVFileViewerModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        fileName={previewFile?.name || ''}
        fileUrl={previewFile?.url || ''}
        fileSize={previewFile?.size}
      />
    </div>
  )
}
