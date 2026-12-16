import type { SkillOrGroupDTO } from '@/domain/models/HmJd'
import { formatOrBranchSkills } from '../../skillOrGroupHelpers'

export interface SkillOrGroupsPanelProps {
  groups: SkillOrGroupDTO[]
  variant?: 'form' | 'compact'
}

export function SkillOrGroupsPanel({
  groups,
  variant = 'form',
}: SkillOrGroupsPanelProps) {
  if (!groups.length) return null

  const isCompact = variant === 'compact'

  return (
    <div className={isCompact ? 'space-y-2' : 'space-y-2 mb-4'}>
      <div>
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Nhóm kỹ năng OR
        </span>
        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Ứng viên chỉ cần đạt <strong className="font-semibold">một</strong>{' '}
          nhánh trong mỗi nhóm (khác must-have — phải có{' '}
          <strong className="font-semibold">tất cả</strong>).
        </p>
      </div>
      <ul className="space-y-2">
        {groups.map((group, gIdx) => (
          <li
            key={`${group.group_name}-${gIdx}`}
            className="rounded-xl border border-violet-200/80 bg-violet-50/50 px-3 py-2.5 dark:border-violet-900/50 dark:bg-violet-950/20"
          >
            <p className="text-xs font-bold text-violet-900 dark:text-violet-200">
              {group.group_name}
              {group.min_match > 1 ? (
                <span className="ml-1.5 font-medium text-violet-600 dark:text-violet-300">
                  (cần ≥{group.min_match} nhánh)
                </span>
              ) : null}
            </p>
            <ol className="mt-2 space-y-1.5">
              {group.options.map((branch, bIdx) => (
                <li
                  key={bIdx}
                  className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300"
                >
                  {bIdx > 0 && (
                    <span className="rounded bg-violet-200/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-800 dark:bg-violet-900/60 dark:text-violet-200">
                      hoặc
                    </span>
                  )}
                  <span className="rounded-lg border border-violet-200/70 bg-white/80 px-2 py-0.5 font-medium dark:border-violet-800/50 dark:bg-[#0E1522]">
                    {formatOrBranchSkills(branch)}
                  </span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </div>
  )
}