// Các component UI nhỏ dùng chung trong modal chi tiết CV.
import type { ReactNode } from 'react'
import {
  SKILL_TYPES,
  SKILL_TYPE_LABELS,
  type DepthEvaluation,
  type ProvenSkill,
  type SkillDetail,
  type SkillType,
} from '@/domain/models/CV'
import {
  formatMonth,
  formatMonthsDuration,
  toNumber,
} from '../../cvHelpers'

export const Card = ({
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

export const CardTitle = ({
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

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-2xl border border-dashed border-stone-200 bg-white p-10 text-center text-xs text-stone-400 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400">
    {children}
  </div>
)

export const InfoRow = ({
  label,
  value,
}: {
  label: string
  value?: ReactNode
}) => (
  <div className="flex items-start justify-between gap-4 py-2.5">
    <span className="shrink-0 text-xs text-stone-500 dark:text-slate-400">
      {label}
    </span>
    <span className="text-right text-xs font-semibold text-stone-900 break-all dark:text-slate-200">
      {value || (
        <span className="font-normal italic text-stone-400 dark:text-slate-500">
          Chưa cập nhật
        </span>
      )}
    </span>
  </div>
)

export const TextBlock = ({
  label,
  text,
}: {
  label: string
  text?: string | null
}) =>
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

export const DateRange = ({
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

export const ExtLink = ({
  href,
  children,
}: {
  href: string
  children: ReactNode
}) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center gap-1 font-semibold text-stone-600 underline decoration-stone-300 underline-offset-2 hover:text-stone-900 hover:decoration-stone-900 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-white dark:hover:decoration-white"
  >
    {children} ↗
  </a>
)

export const Icon = ({ d }: { d: string }) => (
  <svg
    className="h-3.5 w-3.5 text-stone-400 dark:text-slate-400"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
  </svg>
)

const skillTableShell =
  'overflow-x-auto rounded-xl border border-slate-100 dark:border-[#222E42]'

const skillTableHeadCell =
  'px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400'

const skillTableBodyCell =
  'px-3 py-2.5 align-middle text-xs text-slate-700 dark:text-slate-200'

function sortSkillsByName(skills: SkillDetail[]) {
  return [...skills].sort((a, b) =>
    (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' }),
  )
}

function normalizeSkillGroupKey(skill: SkillDetail): SkillType {
  const raw = (skill.skill_type || 'other').trim().toLowerCase()
  if ((SKILL_TYPES as readonly string[]).includes(raw)) {
    return raw as SkillType
  }
  return 'other'
}

function groupSkillsByCategory(skills: SkillDetail[]) {
  const map = new Map<SkillType, SkillDetail[]>()
  for (const skill of skills) {
    const key = normalizeSkillGroupKey(skill)
    const list = map.get(key) ?? []
    list.push(skill)
    map.set(key, list)
  }
  return SKILL_TYPES.filter((key) => map.has(key)).map((key) => ({
    key,
    label: SKILL_TYPE_LABELS[key],
    skills: sortSkillsByName(map.get(key)!),
  }))
}

/** Skills table: cột Nhóm + danh sách kỹ năng trong nhóm. */
export function CvSkillsGroupedTable({ skills }: { skills: SkillDetail[] }) {
  const groups = groupSkillsByCategory(skills)
  return (
    <div className={skillTableShell}>
      <table className="cv-skill-table w-full min-w-[280px] border-collapse">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/90 text-left dark:border-[#222E42] dark:bg-[#101725]">
            <th className={`${skillTableHeadCell} w-[108px] text-left sm:w-[124px]`}>
              Nhóm
            </th>
            <th className={`${skillTableHeadCell} text-left`}>Kỹ năng</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-[#222E42]">
          {groups.map(({ key, label, skills: groupSkills }) => (
            <tr key={key} className="bg-white dark:bg-[#131926]">
              <td
                className={`${skillTableBodyCell} align-top font-bold text-slate-700 dark:text-slate-200`}
              >
                {label}
              </td>
              <td className={`${skillTableBodyCell} align-top`}>
                <ul className="flex flex-wrap gap-1.5">
                  {groupSkills.map((skill) => {
                    const tooltipParts = [
                      skill.description || null,
                      skill.canonical ? `canonical: ${skill.canonical}` : null,
                    ].filter(Boolean)
                    return (
                      <li key={skill.cv_skill_id}>
                        <span
                          title={
                            tooltipParts.length
                              ? tooltipParts.join(' · ')
                              : undefined
                          }
                          className="inline-flex items-center rounded-lg border border-slate-200/90 bg-slate-50/90 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:border-[#222E42] dark:bg-[#101725] dark:text-slate-100"
                        >
                          {skill.name}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Skills backed by work / project evidence — fixed column grid. */
export function CvProvenSkillsTable({ items }: { items: ProvenSkill[] }) {
  const rows = [...items].sort((a, b) =>
    a.canonical.localeCompare(b.canonical, 'vi', { sensitivity: 'base' }),
  )
  return (
    <div className={skillTableShell}>
      <table className="cv-proven-skill-table w-full min-w-[320px] border-collapse">
        <thead>
          <tr className="border-b border-slate-100 bg-teal-50/60 text-left dark:border-[#222E42] dark:bg-teal-950/25">
            <th className={`${skillTableHeadCell} text-left text-teal-800 dark:text-teal-200`}>
              Kỹ năng
            </th>
            <th
              className={`${skillTableHeadCell} w-[100px] text-right text-teal-800 dark:text-teal-200`}
            >
              Thời lượng
            </th>
            <th
              className={`${skillTableHeadCell} w-[72px] text-center text-teal-800 dark:text-teal-200`}
            >
              Công ty
            </th>
            <th
              className={`${skillTableHeadCell} w-[64px] text-center text-teal-800 dark:text-teal-200`}
            >
              Dự án
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-[#222E42]">
          {rows.map((ps) => {
            const dur = formatMonthsDuration(ps.total_months_used) || '—'
            return (
              <tr key={ps.canonical} className="bg-white dark:bg-[#131926]">
                <td
                  className={`${skillTableBodyCell} font-semibold text-teal-900 dark:text-teal-100`}
                >
                  {ps.canonical}
                </td>
                <td
                  className={`${skillTableBodyCell} text-right tabular-nums font-semibold text-teal-800 dark:text-teal-200`}
                >
                  {dur}
                </td>
                <td
                  className={`${skillTableBodyCell} text-center tabular-nums text-slate-600 dark:text-slate-300`}
                >
                  {ps.work_exp_count > 0 ? ps.work_exp_count : '—'}
                </td>
                <td
                  className={`${skillTableBodyCell} text-center tabular-nums text-slate-600 dark:text-slate-300`}
                >
                  {ps.project_count > 0 ? ps.project_count : '—'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export const SkillPill = ({ skill }: { skill: SkillDetail }) => {
  const years = toNumber(skill.years_of_experience)
  const durationLabel =
    years !== null && years > 0
      ? `${years}y`
      : formatMonthsDuration(skill.months_of_experience)
  const categoryKey = (skill.skill_type || '').toLowerCase() as SkillType
  const categoryLabel =
    categoryKey && categoryKey !== 'soft' && categoryKey !== 'other'
      ? SKILL_TYPE_LABELS[categoryKey]
      : undefined
  const tooltipParts = [
    categoryLabel ? `Nhóm: ${categoryLabel}` : null,
    skill.description || null,
    skill.canonical ? `canonical: ${skill.canonical}` : null,
  ].filter(Boolean)
  return (
    <span
      title={tooltipParts.length ? tooltipParts.join(' · ') : undefined}
      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-sm dark:border-[#222E42] dark:bg-[#101725] dark:text-slate-200"
    >
      {skill.name}
      {durationLabel && (
        <span className="rounded-full bg-stone-900 px-1.5 text-[10px] font-bold text-white dark:bg-emerald-600">
          {durationLabel}
        </span>
      )}
    </span>
  )
}

export const ScoreDots = ({ score }: { score: number }) => {
  const clamped = Math.max(0, Math.min(5, Math.round(score)))
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={`h-1.5 w-3 rounded-full ${
            n <= clamped
              ? 'bg-emerald-600 dark:bg-emerald-400'
              : 'bg-emerald-200/80 dark:bg-slate-700'
          }`}
        />
      ))}
    </span>
  )
}

export const DepthEvaluationBlock = ({
  depth,
}: {
  depth?: DepthEvaluation | null
}) => {
  if (!depth) return null
  return (
    <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/45 dark:border-emerald-900/50 dark:bg-emerald-950/20 px-3.5 py-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
          Đánh giá chiều sâu AI
        </span>
        {depth.ownership_level && (
          <span className="rounded-md border border-emerald-200 dark:border-emerald-800/70 bg-white/80 dark:bg-emerald-950/60 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 dark:text-emerald-200">
            Mức độ làm chủ: {depth.ownership_level}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span>Độ phức tạp:</span>
          <strong className="text-slate-900 dark:text-slate-100">
            {depth.technical_complexity_score}/5
          </strong>
          <ScoreDots score={depth.technical_complexity_score} />
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span>Tác động:</span>
          <strong className="text-slate-900 dark:text-slate-100">
            {depth.impact_score}/5
          </strong>
          <ScoreDots score={depth.impact_score} />
        </span>
      </div>

      {depth.evidence_quote && (
        <p className="border-l-2 border-emerald-500/70 pl-2.5 text-[11px] italic leading-relaxed text-slate-600 dark:text-slate-300">
          &ldquo;{depth.evidence_quote}&rdquo;
        </p>
      )}
    </div>
  )
}

export const EnrichmentTagsRow = ({
  skills,
  domains,
  technicalFocus,
}: {
  skills?: string[]
  domains?: string[]
  technicalFocus?: string[]
}) => {
  const hasSkills = Boolean(skills && skills.length > 0)
  const hasDomains = Boolean(domains && domains.length > 0)
  const hasFocus = Boolean(technicalFocus && technicalFocus.length > 0)
  if (!hasSkills && !hasDomains && !hasFocus) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      {skills?.map((s) => (
        <span
          key={`sk-${s}`}
          className="rounded-md border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300"
        >
          {s}
        </span>
      ))}
      {domains?.map((d) => (
        <span
          key={`dm-${d}`}
          className="rounded-md border border-teal-200/80 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/30 px-2 py-0.5 text-[10.5px] font-semibold text-teal-700 dark:text-teal-300"
        >
          {d}
        </span>
      ))}
      {technicalFocus?.map((tf) => (
        <span
          key={`tf-${tf}`}
          className="rounded-md border border-slate-200/80 dark:border-[#2E3C54] bg-slate-100/80 dark:bg-[#1C2638] px-2 py-0.5 text-[10.5px] font-medium text-slate-700 dark:text-slate-300"
        >
          {tf.replace(/_/g, ' ')}
        </span>
      ))}
    </div>
  )
}

export const EditIconButton = ({
  onClick,
  title = 'Chỉnh sửa',
  disabled = false,
}: {
  onClick: () => void
  title?: string
  disabled?: boolean
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    title={disabled ? 'Hiring Manager chỉ có quyền xem hồ sơ' : title}
    aria-label={title}
    className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/80 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-stone-400"
  >
    <svg
      className="w-3.5 h-3.5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.75}
        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
      />
    </svg>
  </button>
)
