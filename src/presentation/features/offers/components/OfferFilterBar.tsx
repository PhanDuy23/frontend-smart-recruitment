import { type FC } from 'react'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { type OfferStatus, type OfferMetricsData } from '@/domain/models/Offer'

export type OfferCvStatusFilter = 'INTERVIEW_PASSED' | 'HIRED' | 'ALL'

export interface OfferFilterBarProps {
  sessions: RecruitmentSession[]
  selectedSessionId: string
  onSelectSessionId: (id: string) => void
  cvStatusFilter: OfferCvStatusFilter
  onSelectCvStatusFilter: (status: OfferCvStatusFilter) => void
  statusFilter: OfferStatus
  onSelectStatusFilter: (status: OfferStatus) => void
  searchTerm: string
  onSearchTermChange: (term: string) => void
  metrics: OfferMetricsData
  cvCounts: { passed: number; hired: number }
  loading: boolean
  onRefresh: () => void
}

export const OfferFilterBar: FC<OfferFilterBarProps> = ({
  sessions,
  selectedSessionId,
  onSelectSessionId,
  cvStatusFilter,
  onSelectCvStatusFilter,
  statusFilter,
  onSelectStatusFilter,
  searchTerm,
  onSearchTermChange,
  metrics,
  cvCounts,
  loading,
  onRefresh,
}) => {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs mb-6 dark:border-[#222E42] dark:bg-[#131926]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Session Selector */}
        <div className="flex items-center gap-2 min-w-[240px] flex-1 max-w-sm">
          <span className="text-xs font-semibold text-stone-600 dark:text-slate-300 shrink-0">
            Phiên:
          </span>
          <select
            value={selectedSessionId}
            onChange={(e) => onSelectSessionId(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:[color-scheme:dark] cursor-pointer"
          >
            <option
              value=""
              className="bg-white text-stone-500 dark:bg-[#131926] dark:text-slate-400"
            >
              -- Chọn phiên tuyển dụng --
            </option>
            <option
              value="ALL"
              className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100"
            >
              Tất cả phiên tuyển dụng ({sessions.length})
            </option>
            {sessions.map((s) => (
              <option
                key={s.id}
                value={s.id}
                className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100"
              >
                #{s.intake_code || s.jd_role} - {s.jd_role || 'Vị trí'} (
                {s.status === 'OPEN' ? 'Mở' : 'Đóng'})
              </option>
            ))}
          </select>
        </div>

        {/* CV Status Filter (Default: Đã đạt phỏng vấn) */}
        <div className="flex items-center gap-2 min-w-[190px] flex-1 max-w-xs">
          <span className="text-xs font-semibold text-stone-600 dark:text-slate-300 shrink-0">
            Hồ sơ:
          </span>
          <select
            aria-label="Lọc trạng thái hồ sơ"
            value={cvStatusFilter}
            onChange={(e) =>
              onSelectCvStatusFilter(e.target.value as OfferCvStatusFilter)
            }
            disabled={!selectedSessionId}
            className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:[color-scheme:dark] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="INTERVIEW_PASSED">
              Đã đạt phỏng vấn ({selectedSessionId ? cvCounts.passed : 0})
            </option>
            <option value="HIRED">
              Đã tuyển ({selectedSessionId ? cvCounts.hired : 0})
            </option>
            <option value="ALL">
              Tất cả ({selectedSessionId ? metrics.total : 0})
            </option>
          </select>
        </div>

        {/* Status Select Filter */}
        <div className="flex items-center gap-2 min-w-[200px] flex-1 max-w-xs">
          <span className="text-xs font-semibold text-stone-600 dark:text-slate-300 shrink-0">
            Offer:
          </span>
          <select
            value={statusFilter}
            onChange={(e) => onSelectStatusFilter(e.target.value as OfferStatus)}
            disabled={!selectedSessionId}
            className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:[color-scheme:dark] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="ALL">
              Tất cả ({selectedSessionId ? metrics.total : 0})
            </option>
            <option value="PENDING_OFFER">
              Chờ thiết lập Offer ({selectedSessionId ? metrics.pending : 0})
            </option>
            <option value="OFFER_SET">
              Đã có Offer ({selectedSessionId ? metrics.set : 0})
            </option>
            <option value="OFFER_SENT">
              Đã gửi thư Offer ({selectedSessionId ? metrics.sent : 0})
            </option>
            <option value="ACCEPTED">
              Đã tiếp nhận ({selectedSessionId ? metrics.accepted : 0})
            </option>
            <option value="REJECTED">
              Từ chối ({selectedSessionId ? metrics.rejected : 0})
            </option>
            <option value="CANCELLED">
              Đã hủy Offer ({selectedSessionId ? metrics.cancelled : 0})
            </option>
          </select>
        </div>

        {/* Search Box */}
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchTermChange(e.target.value)}
            disabled={!selectedSessionId}
            placeholder="Tìm theo tên, email, SĐT, vị trí..."
            className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-50 disabled:cursor-not-allowed"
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
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600 dark:hover:text-slate-200"
            >
              ✕
            </button>
          )}
        </div>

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
    </div>
  )
}
