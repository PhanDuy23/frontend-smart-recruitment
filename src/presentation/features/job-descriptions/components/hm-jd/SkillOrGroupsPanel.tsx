// Panel cấu hình các nhóm kỹ năng thay thế (điều kiện OR) trong JD.
import { useState } from 'react'
import type { SkillOrGroupDTO } from '@/domain/models/JD'
import { formatOrBranchSkills } from '../../skillOrGroupHelpers'

export interface SkillOrGroupsPanelProps {
  groups: SkillOrGroupDTO[]
  variant?: 'form' | 'compact'
  editable?: boolean
  busy?: boolean
  onChange?: (groups: SkillOrGroupDTO[]) => void
}

function parseBranchSkills(raw: string): string[] {
  return raw
    .split('+')
    .map((s) => s.trim())
    .filter(Boolean)
}

function parseBranchesInput(raw: string): string[][] {
  return raw
    .split(/[,;\n]+/)
    .map(parseBranchSkills)
    .filter((branch) => branch.length > 0)
}

export function SkillOrGroupsPanel({
  groups,
  variant = 'form',
  editable = false,
  busy = false,
  onChange,
}: SkillOrGroupsPanelProps) {
  const canEdit = editable && typeof onChange === 'function'
  const [isAddingGroup, setIsAddingGroup] = useState(false)
  const [groupNameDraft, setGroupNameDraft] = useState('')
  const [branchesDraft, setBranchesDraft] = useState('')
  const [branchDrafts, setBranchDrafts] = useState<Record<number, string>>({})

  if (!groups.length && !canEdit) return null

  const isCompact = variant === 'compact'

  const handleAddGroup = () => {
    if (!onChange) return
    const name = groupNameDraft.trim()
    const options = parseBranchesInput(branchesDraft).slice(0, 20)
    if (!name || !options.length) return
    onChange([
      ...groups,
      {
        group_name: name,
        min_match: 1,
        options,
      },
    ])
    setGroupNameDraft('')
    setBranchesDraft('')
    setIsAddingGroup(false)
  }

  const handleRemoveGroup = (gIdx: number) => {
    if (!onChange) return
    onChange(groups.filter((_, idx) => idx !== gIdx))
  }

  const handleRemoveBranch = (gIdx: number, bIdx: number) => {
    if (!onChange) return
    const target = groups[gIdx]
    if (!target) return
    const nextOptions = target.options.filter((_, idx) => idx !== bIdx)
    if (!nextOptions.length) {
      handleRemoveGroup(gIdx)
      return
    }
    onChange(
      groups.map((g, idx) =>
        idx === gIdx
          ? {
              ...g,
              options: nextOptions,
              min_match: Math.min(g.min_match, nextOptions.length),
            }
          : g,
      ),
    )
  }

  const handleAddBranch = (gIdx: number) => {
    if (!onChange) return
    const raw = branchDrafts[gIdx] ?? ''
    const branch = parseBranchSkills(raw)
    if (!branch.length) return
    onChange(
      groups.map((g, idx) =>
        idx === gIdx && g.options.length < 20
          ? { ...g, options: [...g.options, branch] }
          : g,
      ),
    )
    setBranchDrafts((prev) => ({ ...prev, [gIdx]: '' }))
  }

  return (
    <div className={isCompact ? 'space-y-2' : 'space-y-2 mb-4'}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Nhóm kỹ năng thay thế
          </span>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Ứng viên cần nắm được ít nhất 1 trong các kỹ năng mỗi nhóm
          </p>
        </div>
        {canEdit && !isAddingGroup && groups.length < 20 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setIsAddingGroup(true)}
            className="shrink-0 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            + Thêm nhóm
          </button>
        )}
      </div>

      {canEdit && isAddingGroup && (
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 space-y-2 dark:border-emerald-900/50 dark:bg-emerald-950/20">
          <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2">
            <input
              type="text"
              value={groupNameDraft}
              disabled={busy}
              onChange={(e) => setGroupNameDraft(e.target.value)}
              placeholder="Tên nhóm (VD: Styling)"
            />
            <input
              type="text"
              value={branchesDraft}
              disabled={busy}
              onChange={(e) => setBranchesDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleAddGroup()
                }
              }}
              placeholder="Các lựa chọn, cách nhau dấu phẩy (VD: Tailwind, SCSS, CSS Modules)"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setIsAddingGroup(false)
                setGroupNameDraft('')
                setBranchesDraft('')
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={
                busy ||
                !groupNameDraft.trim() ||
                parseBranchesInput(branchesDraft).length === 0
              }
              onClick={handleAddGroup}
              className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 transition cursor-pointer disabled:opacity-45"
            >
              Thêm nhóm
            </button>
          </div>
        </div>
      )}

      {groups.length > 0 ? (
        <ul className="space-y-2">
          {groups.map((group, gIdx) => (
            <li
              key={`${group.group_name}-${gIdx}`}
              className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3 py-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/20"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  {group.group_name}
                  {group.min_match > 1 ? (
                    <span className="ml-1.5 font-medium text-emerald-600 dark:text-emerald-300">
                      (cần ≥{group.min_match} nhánh)
                    </span>
                  ) : null}
                </p>
                {canEdit && (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Xóa nhóm ${group.group_name}`}
                    onClick={() => handleRemoveGroup(gIdx)}
                    className="text-slate-400 hover:text-rose-500 font-bold leading-none px-1 cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {group.options.map((branch, bIdx) => (
                  <div
                    key={bIdx}
                    className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300"
                  >
                    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/70 bg-white/80 px-2 py-0.5 font-medium dark:border-emerald-800/50 dark:bg-[#0E1522]">
                      <span>{formatOrBranchSkills(branch)}</span>
                      {canEdit && (
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Xóa lựa chọn ${formatOrBranchSkills(branch)}`}
                          onClick={() => handleRemoveBranch(gIdx, bIdx)}
                          className="text-slate-400 hover:text-rose-500 font-bold leading-none cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  </div>
                ))}
                {canEdit && group.options.length < 20 && (
                  <div className="inline-flex items-center gap-1 ml-1">
                    <input
                      type="text"
                      value={branchDrafts[gIdx] ?? ''}
                      disabled={busy}
                      onChange={(e) =>
                        setBranchDrafts((prev) => ({
                          ...prev,
                          [gIdx]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleAddBranch(gIdx)
                        }
                      }}
                      placeholder="+ Thêm lựa chọn"
                      className="!py-0.5 !px-2 !text-[11px] !w-36 !rounded-lg"
                    />
                    {(branchDrafts[gIdx] ?? '').trim() && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAddBranch(gIdx)}
                        className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-emerald-950/60 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                      >
                        +
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        canEdit &&
        !isAddingGroup && (
          <p className="text-xs text-slate-400 italic">
            Chưa thêm nhóm kỹ năng thay thế nào.
          </p>
        )
      )}
    </div>
  )
}