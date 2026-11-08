import { useState, useMemo, type FC } from 'react'
import { type SessionCvItem } from '@/domain/models/RecruitmentSession'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'

interface SessionCvTableProps {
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
      const cmp = valA.localeCompare(valB, 'vi', { sensitivity: 'base' })
      return sortDirection === 'asc' ? cmp : -cmp
    })
  }, [filteredCvs, sortField, sortDirection])

  const pagedCvs = useMemo(() => {
    return sortedCvs.slice((page - 1) * pageSize, page * pageSize)
  }, [sortedCvs, page, pageSize])
  return (
    <div className="rs-panel">
      <div className="rs-table-toolbar">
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

        <div style={{ fontSize: '12.5px', color: '#64748b' }}>
          Hiển thị <strong>{filteredCvs.length}</strong> / <strong>{totalCvs}</strong> hồ sơ ứng tuyển
        </div>
      </div>

      {/* CV Data Table */}
      <div className="rs-table-container">
        <table className="rs-data-table">
          <thead>
            <tr>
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
                return (
                  <tr key={cv.id}>
                    <td>
                      <span className="rs-candidate-name">{cv.full_name}</span>
                      <span className="rs-candidate-email">
                        {cv.email || '--'} • {cv.phone || '--'}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600, color: '#334155' }}>
                        {cv.experience_label}
                      </span>
                    </td>
                    <td>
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
