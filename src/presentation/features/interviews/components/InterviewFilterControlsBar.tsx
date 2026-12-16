import { useMemo, useState, type FC } from 'react'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'
import {
  AdvancedFilterButton,
  AdvancedFilterDrawer,
  FilterCheckboxGrid,
  FilterChipsBar,
  FilterDrawerSection,
  SessionFilterSelect,
  toggleMultiValue,
  type FilterChipItem,
  type FilterOptionItem,
} from '@/presentation/components/modal/AdvancedFilterDrawer'

export type InterviewStatusValue =
  | 'PENDING_APPROVAL'
  | 'WAITING_SCHEDULE'
  | 'SCHEDULED'
  | 'INTERVIEWED'

export type InterviewStatusTab = 'ALL' | InterviewStatusValue

export interface InterviewFilterControlsBarProps {
  sessions: RecruitmentSession[]
  selectedSessionId: string
  statusFilters: InterviewStatusValue[]
  searchTerm: string
  loading: boolean
  onChangeSessionId: (id: string) => void
  onChangeStatusFilters: (tabs: InterviewStatusValue[]) => void
  onChangeSearchTerm: (term: string) => void
  onRefresh: () => void
}

const INTERVIEW_STATUS_LABELS: Record<InterviewStatusValue, string> = {
  PENDING_APPROVAL: 'Chờ duyệt',
  WAITING_SCHEDULE: 'Chờ đặt lịch',
  SCHEDULED: 'Đã đặt lịch',
  INTERVIEWED: 'Đã phỏng vấn',
}

export const InterviewFilterControlsBar: FC<
  InterviewFilterControlsBarProps
> = ({
  sessions,
  selectedSessionId,
  statusFilters,
  searchTerm,
  loading,
  onChangeSessionId,
  onChangeStatusFilters,
  onChangeSearchTerm,
  onRefresh,
}) => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [draftSessionId, setDraftSessionId] = useState(selectedSessionId)
  const [draftStatuses, setDraftStatuses] =
    useState<InterviewStatusValue[]>(statusFilters)

  const openDrawer = () => {
    setDraftSessionId(selectedSessionId)
    setDraftStatuses(statusFilters)
    setIsDrawerOpen(true)
  }

  const applyDrawer = () => {
    onChangeSessionId(draftSessionId)
    onChangeStatusFilters(draftStatuses)
    setIsDrawerOpen(false)
  }

  const chips = useMemo<FilterChipItem[]>(() => {
    const items: FilterChipItem[] = []
    if (selectedSessionId && selectedSessionId !== 'ALL') {
      const found = sessions.find((s) => s.id === selectedSessionId)
      const label = found
        ? `#${found.intake_code || found.jd_role}`
        : selectedSessionId.slice(0, 8)
      items.push({
        key: 'session',
        label: `Phiên: ${label}`,
        onRemove: () => onChangeSessionId('ALL'),
      })
    }
    for (const status of statusFilters) {
      items.push({
        key: `status-${status}`,
        label: `Trạng thái: ${INTERVIEW_STATUS_LABELS[status]}`,
        onRemove: () =>
          onChangeStatusFilters(statusFilters.filter((s) => s !== status)),
      })
    }
    return items
  }, [
    selectedSessionId,
    sessions,
    statusFilters,
    onChangeSessionId,
    onChangeStatusFilters,
  ])

  const statusOptions: FilterOptionItem<InterviewStatusValue>[] = [
    {
      value: 'PENDING_APPROVAL',
      label: INTERVIEW_STATUS_LABELS.PENDING_APPROVAL,
    },
    {
      value: 'WAITING_SCHEDULE',
      label: INTERVIEW_STATUS_LABELS.WAITING_SCHEDULE,
    },
    {
      value: 'SCHEDULED',
      label: INTERVIEW_STATUS_LABELS.SCHEDULED,
    },
    {
      value: 'INTERVIEWED',
      label: INTERVIEW_STATUS_LABELS.INTERVIEWED,
    },
  ]

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs mb-6 dark:border-[#222E42] dark:bg-[#131926]">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Search Box */}
        <div className="relative min-w-[220px] flex-1">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onChangeSearchTerm(e.target.value)}
            disabled={!selectedSessionId}
            placeholder="Tìm theo tên, email, SĐT, vị trí..."
            className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-8 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 dark:text-slate-500">
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
          {searchTerm && (
            <button
              type="button"
              onClick={() => onChangeSearchTerm('')}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600 dark:hover:text-slate-200 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <AdvancedFilterButton
          id="interview-advanced-filter-toggle"
          activeCount={chips.length}
          isOpen={isDrawerOpen}
          onClick={openDrawer}
        />

        {/* Refresh Action */}
        <button
          type="button"
          onClick={onRefresh}
          className="rs-btn rs-btn-secondary shrink-0"
          title="Tải lại danh sách"
        >
          <svg
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          <span>Làm mới</span>
        </button>
      </div>

      <FilterChipsBar
        chips={chips}
        onClearAll={() => {
          onChangeSessionId('ALL')
          onChangeStatusFilters([])
        }}
      />

      <AdvancedFilterDrawer
        isOpen={isDrawerOpen}
        subtitle="Lọc ứng viên phỏng vấn theo phiên tuyển dụng và trạng thái"
        onClose={() => setIsDrawerOpen(false)}
        onApply={applyDrawer}
      >
        <FilterDrawerSection
          title="Phiên tuyển dụng"
          hasSelection={Boolean(draftSessionId && draftSessionId !== 'ALL')}
          onClear={() => setDraftSessionId('ALL')}
        >
          <SessionFilterSelect
            ariaLabel="Chọn phiên tuyển dụng"
            sessions={sessions}
            value={draftSessionId}
            onChange={setDraftSessionId}
            includeEmptyOption={true}
            showStatus={true}
          />
        </FilterDrawerSection>

        <FilterDrawerSection
          title="Trạng thái phỏng vấn"
          hasSelection={draftStatuses.length > 0}
          onClear={() => setDraftStatuses([])}
        >
          <FilterCheckboxGrid
            options={statusOptions}
            selected={draftStatuses}
            onToggle={(val) =>
              setDraftStatuses((prev) => toggleMultiValue(prev, val))
            }
          />
        </FilterDrawerSection>
      </AdvancedFilterDrawer>
    </div>
  )
}
