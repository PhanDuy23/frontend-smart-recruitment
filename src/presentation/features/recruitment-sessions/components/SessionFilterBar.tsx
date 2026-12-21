// Thanh tìm kiếm, lọc trạng thái và HR phụ trách trên danh sách phiên.
import { type FC } from 'react'

interface SessionFilterBarProps {
  sessionSearch: string
  setSessionSearch: (val: string) => void
  sessionStatusFilter: string
  setSessionStatusFilter: (val: string) => void
  sessionHrFilter: string
  setSessionHrFilter: (val: string) => void
  hrFilterOptions: { id: string; name: string }[]
  isHr: boolean
  isHrManager: boolean
  totalFiltered: number
  onRefresh: () => void
  onOpenCreateModal: () => void
}

export const SessionFilterBar: FC<SessionFilterBarProps> = ({
  sessionSearch,
  setSessionSearch,
  sessionStatusFilter,
  setSessionStatusFilter,
  sessionHrFilter,
  setSessionHrFilter,
  hrFilterOptions,
  isHr,
  isHrManager,
  totalFiltered,
  onRefresh,
  onOpenCreateModal,
}) => {
  return (
    <div className="rs-filter-bar">
      <div className="rs-filter-left">
        <div className="rs-search-wrap">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            id="rs-search-input"
            aria-label="Tìm kiếm phiên tuyển dụng"
            type="text"
            className="rs-search-input"
            placeholder="Tìm vị trí hoặc mã intake..."
            value={sessionSearch}
            onChange={(e) => setSessionSearch(e.target.value)}
          />
        </div>

        <select
          id="rs-status-filter-select"
          aria-label="Lọc theo trạng thái phiên"
          className="rs-filter-select"
          value={sessionStatusFilter}
          onChange={(e) => setSessionStatusFilter(e.target.value)}
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="OPEN">Đang mở</option>
          <option value="CLOSED">Đã kết thúc</option>
        </select>

        {!isHr && (
          <select
            id="rs-hr-filter-select"
            aria-label="Lọc theo HR phụ trách"
            className="rs-filter-select"
            value={sessionHrFilter}
            onChange={(e) => setSessionHrFilter(e.target.value)}
          >
            <option value="ALL">Tất cả HR</option>
            {hrFilterOptions.map((hr) => (
              <option key={hr.id} value={hr.id}>
                {hr.name}
              </option>
            ))}
            <option value="UNASSIGNED">Chưa phân công</option>
          </select>
        )}
      </div>

      <div className="rs-heading-actions">
        <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">
          Hiển thị <strong>{totalFiltered}</strong> phiên tuyển dụng
        </span>
        <button
          type="button"
          className="rs-btn rs-btn-secondary"
          onClick={onRefresh}
        >
          <span>↻</span> Làm mới
        </button>
        {isHrManager && (
          <button
            type="button"
            className="rs-btn rs-btn-primary"
            onClick={onOpenCreateModal}
          >
            <span>＋</span> Mở phiên tuyển dụng mới
          </button>
        )}
      </div>
    </div>
  )
}

