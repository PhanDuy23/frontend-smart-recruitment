// Thanh lọc phiên, trạng thái offer và tìm kiếm ứng viên.
import { useMemo, useState, type FC } from 'react'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { type OfferStatus } from '@/domain/models/Offer'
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

export type OfferCvStatusValue = 'INTERVIEW_PASSED' | 'HIRED'
export type OfferCvStatusFilter = OfferCvStatusValue | 'ALL'
export type OfferStatusValue = Exclude<OfferStatus, 'ALL'>

export interface OfferFilterBarProps {
  sessions: RecruitmentSession[]
  selectedSessionId: string
  onSelectSessionId: (id: string) => void
  cvStatusFilters: OfferCvStatusValue[]
  onSelectCvStatusFilters: (statuses: OfferCvStatusValue[]) => void
  statusFilters: OfferStatusValue[]
  onSelectStatusFilters: (statuses: OfferStatusValue[]) => void
  searchTerm: string
  onSearchTermChange: (term: string) => void
  loading: boolean
  onRefresh: () => void
}

const CV_STATUS_LABELS: Record<OfferCvStatusValue, string> = {
  INTERVIEW_PASSED: 'Đã đạt phỏng vấn',
  HIRED: 'Đã tuyển',
}

const OFFER_STATUS_LABELS: Record<OfferStatusValue, string> = {
  PENDING_OFFER: 'Chờ thiết lập Offer',
  OFFER_SET: 'Đã có Offer',
  OFFER_SENT: 'Đã gửi thư Offer',
  ACCEPTED: 'Đã tiếp nhận',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy Offer',
}

export const OfferFilterBar: FC<OfferFilterBarProps> = ({
  sessions,
  selectedSessionId,
  onSelectSessionId,
  cvStatusFilters,
  onSelectCvStatusFilters,
  statusFilters,
  onSelectStatusFilters,
  searchTerm,
  onSearchTermChange,
  loading,
  onRefresh,
}) => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [draftSessionId, setDraftSessionId] = useState(selectedSessionId)
  const [draftCvStatuses, setDraftCvStatuses] =
    useState<OfferCvStatusValue[]>(cvStatusFilters)
  const [draftOfferStatuses, setDraftOfferStatuses] =
    useState<OfferStatusValue[]>(statusFilters)

  const openDrawer = () => {
    setDraftSessionId(selectedSessionId)
    setDraftCvStatuses(cvStatusFilters)
    setDraftOfferStatuses(statusFilters)
    setIsDrawerOpen(true)
  }

  const applyDrawer = () => {
    onSelectSessionId(draftSessionId)
    onSelectCvStatusFilters(draftCvStatuses)
    onSelectStatusFilters(draftOfferStatuses)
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
        onRemove: () => onSelectSessionId('ALL'),
      })
    }
    for (const status of cvStatusFilters) {
      items.push({
        key: `cv-status-${status}`,
        label: `Hồ sơ: ${CV_STATUS_LABELS[status]}`,
        onRemove: () =>
          onSelectCvStatusFilters(cvStatusFilters.filter((s) => s !== status)),
      })
    }
    for (const status of statusFilters) {
      items.push({
        key: `offer-status-${status}`,
        label: `Offer: ${OFFER_STATUS_LABELS[status]}`,
        onRemove: () =>
          onSelectStatusFilters(statusFilters.filter((s) => s !== status)),
      })
    }
    return items
  }, [
    selectedSessionId,
    sessions,
    cvStatusFilters,
    statusFilters,
    onSelectSessionId,
    onSelectCvStatusFilters,
    onSelectStatusFilters,
  ])

  const cvStatusOptions: FilterOptionItem<OfferCvStatusValue>[] = [
    {
      value: 'INTERVIEW_PASSED',
      label: CV_STATUS_LABELS.INTERVIEW_PASSED,
    },
    {
      value: 'HIRED',
      label: CV_STATUS_LABELS.HIRED,
    },
  ]

  const offerStatusOptions: FilterOptionItem<OfferStatusValue>[] = [
    {
      value: 'PENDING_OFFER',
      label: OFFER_STATUS_LABELS.PENDING_OFFER,
    },
    {
      value: 'OFFER_SET',
      label: OFFER_STATUS_LABELS.OFFER_SET,
    },
    {
      value: 'OFFER_SENT',
      label: OFFER_STATUS_LABELS.OFFER_SENT,
    },
    {
      value: 'ACCEPTED',
      label: OFFER_STATUS_LABELS.ACCEPTED,
    },
    {
      value: 'REJECTED',
      label: OFFER_STATUS_LABELS.REJECTED,
    },
    {
      value: 'CANCELLED',
      label: OFFER_STATUS_LABELS.CANCELLED,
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
            onChange={(e) => onSearchTermChange(e.target.value)}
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
              onClick={() => onSearchTermChange('')}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600 dark:hover:text-slate-200 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <AdvancedFilterButton
          id="offer-advanced-filter-toggle"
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
          onSelectSessionId('ALL')
          onSelectCvStatusFilters([])
          onSelectStatusFilters([])
        }}
      />

      <AdvancedFilterDrawer
        isOpen={isDrawerOpen}
        subtitle="Lọc ứng viên Offer theo phiên, trạng thái hồ sơ và trạng thái Offer"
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
          title="Trạng thái hồ sơ"
          hasSelection={draftCvStatuses.length > 0}
          onClear={() => setDraftCvStatuses([])}
        >
          <FilterCheckboxGrid
            options={cvStatusOptions}
            selected={draftCvStatuses}
            onToggle={(val) =>
              setDraftCvStatuses((prev) => toggleMultiValue(prev, val))
            }
          />
        </FilterDrawerSection>

        <FilterDrawerSection
          title="Trạng thái Offer"
          hasSelection={draftOfferStatuses.length > 0}
          onClear={() => setDraftOfferStatuses([])}
        >
          <FilterCheckboxGrid
            options={offerStatusOptions}
            selected={draftOfferStatuses}
            onToggle={(val) =>
              setDraftOfferStatuses((prev) => toggleMultiValue(prev, val))
            }
          />
        </FilterDrawerSection>
      </AdvancedFilterDrawer>
    </div>
  )
}
