// Tab kinh nghiệm làm việc và học vấn trong chi tiết CV.
import type { CVDetail } from '@/domain/models/CV'
import {
  EMPLOYMENT_TYPE_LABELS,
  formatMonthsDuration,
  labelOf,
  toNumber,
} from '../../cvHelpers'
import {
  Card,
  DateRange,
  DepthEvaluationBlock,
  Empty,
  EnrichmentTagsRow,
  TextBlock,
} from './CvDetailPrimitives'

export function CvExperienceTab({
  workExperiences,
  expandedExpIds,
  onToggleExp,
}: {
  workExperiences: NonNullable<CVDetail['work_experiences']>
  expandedExpIds: Set<string>
  onToggleExp: (id: string) => void
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-3">
      {workExperiences.length ? (
        <ol className="relative space-y-2.5 border-l-2 border-slate-200 dark:border-[#222E42] pl-6">
          {workExperiences.map((exp) => {
            const isExpanded = expandedExpIds.has(exp.id)
            const hasDetails = Boolean(
              exp.description ||
                exp.responsibilities ||
                exp.achievements ||
                exp.skills_canonical?.length ||
                exp.domains?.length ||
                exp.technical_focus?.length ||
                exp.depth_evaluation,
            )
            return (
              <li key={exp.id} className="relative">
                <span
                  className={`absolute -left-[31px] top-5 h-3 w-3 rounded-full ring-4 ring-slate-50 dark:ring-[#0B0F17] ${exp.is_current ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'}`}
                />
                <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs overflow-hidden">
                  <button
                    type="button"
                    onClick={() => hasDetails && onToggleExp(exp.id)}
                    aria-expanded={hasDetails ? isExpanded : undefined}
                    className={`w-full text-left px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 transition ${
                      hasDetails
                        ? 'cursor-pointer hover:bg-slate-50/80 dark:hover:bg-[#172033]'
                        : 'cursor-default'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {exp.position || 'Vị trí công việc'}
                      </h4>
                      <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                        {exp.company_name || 'Doanh nghiệp'}
                        {exp.location && (
                          <span className="font-normal text-slate-400 dark:text-slate-500">
                            {' '}
                            · {exp.location}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {exp.employment_type && (
                        <span className="rounded-full border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#1E293B] px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-200">
                          {labelOf(EMPLOYMENT_TYPE_LABELS, exp.employment_type)}
                        </span>
                      )}
                      {exp.is_current && (
                        <span className="rounded-full border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Đang làm việc
                        </span>
                      )}
                      <DateRange
                        start={exp.start_date}
                        end={exp.end_date}
                        isCurrent={exp.is_current}
                      />
                      {formatMonthsDuration(exp.duration_months) && (
                        <span className="whitespace-nowrap rounded-lg bg-slate-100 dark:bg-[#1C2638] px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {formatMonthsDuration(exp.duration_months)}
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
                      <TextBlock label="Mô tả" text={exp.description} />
                      <TextBlock
                        label="Trách nhiệm"
                        text={exp.responsibilities}
                      />
                      <TextBlock label="Thành tích" text={exp.achievements} />
                      <EnrichmentTagsRow
                        skills={exp.skills_canonical}
                        domains={exp.domains}
                        technicalFocus={exp.technical_focus}
                      />
                      <DepthEvaluationBlock depth={exp.depth_evaluation} />
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <Empty>Chưa có kinh nghiệm làm việc.</Empty>
      )}
    </div>
  )
}

export function CvEducationTab({
  educations,
  variant = 'page',
}: {
  educations: NonNullable<CVDetail['educations']>
  variant?: 'page' | 'embedded'
}) {
  const rootClass =
    variant === 'embedded' ? 'space-y-3' : 'mx-auto max-w-4xl space-y-4'

  return (
    <div className={rootClass}>
      {educations.length ? (
        educations.map((edu) => {
          const gpa = toNumber(edu.gpa)
          return (
            <Card key={edu.id} className="space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {edu.institution || 'Cơ sở đào tạo'}
                  </h4>
                  <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {[edu.degree, edu.field_of_study]
                      .filter(Boolean)
                      .join(' · ') || 'Chưa rõ bằng cấp'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {edu.is_tech_major && (
                    <span className="rounded-lg border border-sky-200/80 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/40 px-2 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                      Chuyên ngành CNTT
                    </span>
                  )}
                  {gpa !== null && (
                    <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                      GPA {gpa}
                      {edu.gpa_scale ? ` / ${edu.gpa_scale}` : ''}
                    </span>
                  )}
                  <DateRange start={edu.start_date} end={edu.end_date} />
                </div>
              </div>
              {edu.description && (
                <p className="whitespace-pre-line border-t border-slate-100 dark:border-[#222E42] pt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {edu.description}
                </p>
              )}
            </Card>
          )
        })
      ) : variant === 'embedded' ? (
        <p className="text-xs italic text-slate-400 dark:text-slate-500">
          Chưa có dữ liệu học vấn.
        </p>
      ) : (
        <Empty>Chưa có dữ liệu học vấn.</Empty>
      )}
    </div>
  )
}
