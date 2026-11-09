import { useState, useMemo, type FC } from 'react'
import { type SessionCvItem } from '@/domain/models/RecruitmentSession'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import { parseCandidateInfo } from '../helpers'

interface SessionCvTableProps {
  sessionLevel?: string | null
  cvSearch: string
  setCvSearch: (val: string) => void
  cvStatusFilter: string
  setCvStatusFilter: (val: string) => void
  filteredCvs: SessionCvItem[]
  totalCvs: number
  loadingCvs: boolean
  submittingCvId: string | null
  onOpenUploadModal: () => void
  onOpenCvModal: (cv: SessionCvItem) => void
  onApproveCv: (cv: SessionCvItem) => void
  onRejectCv: (cv: SessionCvItem) => void
}

export const SessionCvTable: FC<SessionCvTableProps> = ({
  sessionLevel,
  cvSearch,
  setCvSearch,
  cvStatusFilter,
  setCvStatusFilter,
  filteredCvs,
  totalCvs,
  loadingCvs,
  submittingCvId,
  onOpenUploadModal,
  onOpenCvModal,
  onApproveCv,
  onRejectCv,
}) => {
  // Sorting & Pagination state
  type SortField = 'full_name' | 'experience_label' | 'status'
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const handleSort = (field: string) => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc')
      } else {
        setSortField(null)
        setSortDirection('asc')
      }
    } else {
      setSortField(field as SortField)
      setSortDirection('asc')
    }
  }

  const sortedCvs = useMemo(() => {
    if (!sortField) return filteredCvs
    return [...filteredCvs].sort((a, b) => {
      let valA = a[sortField] || ''
      let valB = b[sortField] || ''
      if (sortField === 'full_name') {
        valA = parseCandidateInfo(a, sessionLevel).displayName
        valB = parseCandidateInfo(b, sessionLevel).displayName
      } else if (sortField === 'experience_label') {
        valA = parseCandidateInfo(a, sessionLevel).experience
        valB = parseCandidateInfo(b, sessionLevel).experience
      }
      const cmp = valA.localeCompare(valB, 'vi', { sensitivity: 'base' })
      return sortDirection === 'asc' ? cmp : -cmp
    })
  }, [filteredCvs, sortField, sortDirection, sessionLevel])

  const pagedCvs = useMemo(() => {
    return sortedCvs.slice((page - 1) * pageSize, page * pageSize)
  }, [sortedCvs, page, pageSize])

  return (
    <div className="rs-panel rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs">
      <div className="rs-table-toolbar border-b border-slate-100 dark:border-[#222E42] bg-white dark:bg-[#131926]">
        <div className="rs-table-toolbar-left">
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
              type="text"
              className="rs-search-input"
              placeholder="Tìm theo tên ứng viên, kỹ năng hoặc email..."
              value={cvSearch}
              onChange={(e) => setCvSearch(e.target.value)}
            />
          </div>

          <select
            className="rs-filter-select"
            value={cvStatusFilter}
            onChange={(e) => setCvStatusFilter(e.target.value)}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Chờ duyệt</option>
            <option value="APPROVED">Đã duyệt</option>
            <option value="REJECTED">Từ chối</option>
          </select>

          <button
            type="button"
            className="rs-btn rs-btn-primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              padding: '8px 14px',
              whiteSpace: 'nowrap',
            }}
            onClick={onOpenUploadModal}
          >
            <svg
              style={{ width: '14px', height: '14px' }}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            Tải lên CV
          </button>
        </div>

        <div className="rs-table-counter">
          Hiển thị{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-100">
            {filteredCvs.length}
          </strong>{' '}
          /{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-100">
            {totalCvs}
          </strong>{' '}
          hồ sơ ứng tuyển
        </div>
      </div>

      {/* CV Data Table */}
      <div className="rs-table-container">
        <table className="rs-data-table">
          <thead>
            <tr className="bg-slate-50/70 dark:bg-[#101725] border-b border-slate-200/80 dark:border-[#222E42]">
              <SortableTh
                field="full_name"
                currentSortField={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              >
                Họ và tên ứng viên
              </SortableTh>
              <SortableTh
                field="experience_label"
                currentSortField={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              >
                Kinh nghiệm
              </SortableTh>
              <SortableTh>Kỹ năng nổi bật</SortableTh>
              <SortableTh
                field="status"
                currentSortField={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
                style={{ minWidth: '140px', whiteSpace: 'nowrap' }}
              >
                Trạng thái
              </SortableTh>
              <SortableTh
                align="center"
                style={{ textAlign: 'center', whiteSpace: 'nowrap' }}
              >
                Thao tác
              </SortableTh>
            </tr>
          </thead>
          <tbody>
            {loadingCvs ? (
              <tr>
                <td colSpan={5}>
                  <div className="rs-empty-state">
                    <div className="rs-empty-state-icon">⏳</div>
                    <h3>Đang tải danh sách hồ sơ ứng tuyển...</h3>
                  </div>
                </td>
              </tr>
            ) : filteredCvs.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <div className="rs-empty-state">
                    <div className="rs-empty-state-icon">📄</div>
                    <h3>Chưa có hồ sơ ứng tuyển nào khớp bộ lọc</h3>
                    <p>
                      Ứng viên gửi email ứng tuyển chứa mã intake sẽ xuất hiện tự
                      động tại đây.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              pagedCvs.map((cv) => {
                const statusCls = cv.status.toLowerCase()
                const isBusy = submittingCvId === cv.id

                const parsed = parseCandidateInfo(cv, sessionLevel)

                return (
                  <tr key={cv.id}>
                    <td>
                      <span className="rs-candidate-name">{parsed.displayName}</span>
                      <span className="rs-candidate-email">
                        {parsed.contactSubtitle}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`rs-candidate-experience ${
                          parsed.isFresherOrNoExp ? 'rs-candidate-experience--muted' : ''
                        }`}
                      >
                        {parsed.experience}
                      </span>
                    </td>
                    <td>
                      {(cv.skills || []).length > 0 ? (
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '4px',
                            maxWidth: '340px',
                          }}
                        >
                          {(cv.skills || []).slice(0, 3).map((sk, idx) => (
                            <span
                              key={`${sk}-${idx}`}
                              className="rs-skill-pill"
                              style={{
                                fontSize: '11px',
                                padding: '2px 8px',
                              }}
                            >
                              {sk}
                            </span>
                          ))}
                          {(cv.skills || []).length > 3 && (
                            <span
                              className="rs-skill-pill more"
                              style={{ fontSize: '10px' }}
                            >
                              +{cv.skills.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span
                          style={{
                            fontSize: '11.5px',
                            color: '#94a3b8',
                            fontStyle: 'italic',
                          }}
                        >
                          Chưa cập nhật kỹ năng
                        </span>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span className={`rs-cv-status-text ${statusCls}`}>
                        {cv.status_label}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <div
                        style={{
                          display: 'inline-flex',
                          gap: '8px',
                          justifyContent: 'center',
                        }}
                      >
                        <button
                          type="button"
                          className="rs-btn-cv-view"
                          onClick={() => onOpenCvModal(cv)}
                          title="Xem chi tiết CV"
                        >
                          Xem CV
                        </button>
                        <button
                          type="button"
                          className="rs-btn-cv-approve"
                          disabled={isBusy}
                          onClick={() => onApproveCv(cv)}
                          title="Duyệt hồ sơ này"
                        >
                          Duyệt
                        </button>
                        <button
                          type="button"
                          className="rs-btn-cv-reject"
                          disabled={isBusy}
                          onClick={() => onRejectCv(cv)}
                          title="Từ chối hồ sơ này"
                        >
                          Từ chối
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination
        page={page}
        pageSize={pageSize}
        total={filteredCvs.length}
        onPageChange={setPage}
        onPageSizeChange={(newSize) => {
          setPageSize(newSize)
          setPage(1)
        }}
        label="hồ sơ"
      />
    </div>
  )
}
