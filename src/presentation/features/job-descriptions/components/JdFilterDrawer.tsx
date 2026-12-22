// Drawer bộ lọc nâng cao cho danh sách JD (cấp bậc, loại hình, hình thức, trạng thái).
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { EmploymentType, AnyJdStatus, WorkMode } from '@/domain/models/JD'
import { employmentTypeLabels, jdLabels, jdValueLabels } from '../constants'
import { JD_LEVELS } from './JdDocument'

export interface JdFilterState {
  levels: string[]
  employmentTypes: EmploymentType[]
  workModes: WorkMode[]
  statuses: AnyJdStatus[]
}

export const EMPTY_JD_FILTER: JdFilterState = {
  levels: [],
  employmentTypes: [],
  workModes: [],
  statuses: [],
}

export const EMPLOYMENT_TYPE_OPTIONS: readonly EmploymentType[] = [
  'FULL_TIME',
  'PART_TIME',
  'INTERNSHIP',
  'CONTRACT',
  'FREELANCE',
]

export const WORK_MODE_OPTIONS: readonly WorkMode[] = [
  'ONSITE',
  'HYBRID',
  'REMOTE',
]

export function countJdFilters(filters: JdFilterState): number {
  return (
    filters.levels.length +
    filters.employmentTypes.length +
    filters.workModes.length +
    filters.statuses.length
  )
}

function toggleValue<T extends string>(list: readonly T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value]
}

function FilterSectionCard({
  title,
  hasSelection,
  onClear,
  children,
}: {
  title: string
  hasSelection: boolean
  onClear: () => void
  children: ReactNode
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200/70 dark:border-[#1E2638] bg-slate-50/60 dark:bg-[#0E1522] p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          {title}
        </h4>
        {hasSelection && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer"
          >
            Bỏ chọn
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

function CheckboxGrid<T extends string>({
  options,
  selected,
  getLabel,
  onToggle,
}: {
  options: readonly T[]
  selected: readonly T[]
  getLabel: (value: T) => string
  onToggle: (value: T) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((option) => {
        const checked = selected.includes(option)
        return (
          <label
            key={option}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              checked
                ? 'border-emerald-500/70 dark:border-emerald-500/60 bg-emerald-50/70 dark:bg-[#0E1D2D] text-emerald-950 dark:text-emerald-200 shadow-xs'
                : 'border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-[#2E3C54]'
            }`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(option)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600 shrink-0"
            />
            <span className="truncate">{getLabel(option)}</span>
          </label>
        )
      })}
    </div>
  )
}

export interface JdFilterDrawerProps {
  draft: JdFilterState
  statusOptions: readonly AnyJdStatus[]
  onPatchDraft: (patch: Partial<JdFilterState>) => void
  onClose: () => void
  onApply: () => void
}

export function JdFilterDrawer({
  draft,
  statusOptions,
  onPatchDraft,
  onClose,
  onApply,
}: JdFilterDrawerProps) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bộ lọc nâng cao"
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-in-right relative flex h-full w-full max-w-[520px] flex-col border-l border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl"
      >
        {/* Header */}
        <header className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-[#1E2638] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400">
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                />
              </svg>
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Bộ lọc nâng cao
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Lọc danh sách JD theo cấp bậc, hình thức và trạng thái
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng bộ lọc nâng cao"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2638] hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <svg
              className="h-4 w-4"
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
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <FilterSectionCard
            title="Cấp bậc"
            hasSelection={draft.levels.length > 0}
            onClear={() => onPatchDraft({ levels: [] })}
          >
            <CheckboxGrid
              options={JD_LEVELS}
              selected={draft.levels}
              getLabel={(lvl) => lvl}
              onToggle={(lvl) =>
                onPatchDraft({ levels: toggleValue(draft.levels, lvl) })
              }
            />
          </FilterSectionCard>

          <FilterSectionCard
            title="Hình thức"
            hasSelection={
              draft.employmentTypes.length > 0 || draft.workModes.length > 0
            }
            onClear={() =>
              onPatchDraft({ employmentTypes: [], workModes: [] })
            }
          >
            <div className="space-y-3">
              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Loại hình công việc
                </span>
                <CheckboxGrid
                  options={EMPLOYMENT_TYPE_OPTIONS}
                  selected={draft.employmentTypes}
                  getLabel={(t) => employmentTypeLabels[t]}
                  onToggle={(t) =>
                    onPatchDraft({
                      employmentTypes: toggleValue(draft.employmentTypes, t),
                    })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Hình thức làm việc
                </span>
                <CheckboxGrid
                  options={WORK_MODE_OPTIONS}
                  selected={draft.workModes}
                  getLabel={(m) => jdValueLabels[m] || m}
                  onToggle={(m) =>
                    onPatchDraft({
                      workModes: toggleValue(draft.workModes, m),
                    })
                  }
                />
              </div>
            </div>
          </FilterSectionCard>

          <FilterSectionCard
            title="Trạng thái"
            hasSelection={draft.statuses.length > 0}
            onClear={() => onPatchDraft({ statuses: [] })}
          >
            <CheckboxGrid
              options={statusOptions}
              selected={draft.statuses}
              getLabel={(st) => jdLabels[st] || st}
              onToggle={(st) =>
                onPatchDraft({ statuses: toggleValue(draft.statuses, st) })
              }
            />
          </FilterSectionCard>
        </div>

        {/* Footer */}
        <footer className="shrink-0 border-t border-slate-200/80 dark:border-[#1E2638] bg-slate-50/80 dark:bg-[#0E1522] px-5 py-3.5">
          <div className="flex items-center justify-end gap-2">
            <button
              id="jd-f-cancel"
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              id="jd-f-apply"
              type="button"
              onClick={onApply}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white shadow-xs transition cursor-pointer"
            >
              Áp dụng bộ lọc
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
