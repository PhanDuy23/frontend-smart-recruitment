// Bảng danh sách CV thuộc một phiên tuyển dụng (chọn hàng loạt, phân trang, sắp xếp).
import { useCallback, useMemo, useState, type FC } from 'react'
import {
  type CVDetail,
  type CvSortField,
  type CvStatus,
  type SortOrder,
} from '@/domain/models/CV'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import { type CvStatusStage } from '@/presentation/components/modal/ChangeCvStatusModal'
import { SessionCvTableRow } from './SessionCvTableRow'
export { renderCvProcessingStatusBadge } from './sessionCvBadges'

interface SessionCvTableProps {
  sessionLevel?: string | null
  cvs: CVDetail[]
  totalCvs: number
  loadingCvs: boolean
  page: number
  pageSize: number
  onPageChange: (val: number) => void
  onPageSizeChange: (val: number) => void
  sortField: CvSortField
  sortOrder: SortOrder
  onSort: (field: CvSortField) => void
  onOpenCvModal: (cv: CVDetail) => void
  onOpenScoreModal?: (cv: CVDetail) => void
  onOpenJdMatchModal?: (cv: CVDetail) => void
  onOpenOcrReview?: (cv: CVDetail) => void
  onOpenStatusModal: (cvs: CVDetail[]) => void
  onCvStatusChange?: (cv: CVDetail, status: CvStatus) => Promise<void>
  statusStage?: CvStatusStage
  onApproveCv?: (cv: CVDetail) => void
  onRejectCv?: (cv: CVDetail) => void
  onSendEmail?: (cv: CVDetail) => void
  onBatchApprove?: (cvs: CVDetail[]) => void
  onBatchReject?: (cvs: CVDetail[]) => void
  readOnly?: boolean
}

export const SessionCvTable: FC<SessionCvTableProps> = ({
  cvs,
  totalCvs,
  loadingCvs,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  sortField,
  sortOrder,
  onSort,
  onOpenCvModal,
  onOpenScoreModal,
  onOpenJdMatchModal,
  onOpenOcrReview,
  onOpenStatusModal,
  onCvStatusChange,
  statusStage = 'screening',
  readOnly = false,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [statusUpdatingIds, setStatusUpdatingIds] = useState<Set<string>>(
    new Set(),
  )

  const emptyColSpan = readOnly ? 6 : 7
  const metricSortField =
    sortField === 'jd_cv_similarity' ? 'jd_cv_similarity' : 'final_score'

  const isAllSelected = useMemo(
    () => cvs.length > 0 && cvs.every((c) => selectedIds.has(c.id)),
    [cvs, selectedIds],
  )

  const selectedCvs = useMemo(
    () => cvs.filter((c) => selectedIds.has(c.id)),
    [cvs, selectedIds],
  )
  const visibleSelectedCount = selectedCvs.length

  const toggleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      if (cvs.length > 0 && cvs.every((c) => prev.has(c.id))) {
        return new Set()
      }
      return new Set(cvs.map((c) => c.id))
    })
  }, [cvs])

  const toggleSelectRow = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const markStatusUpdating = useCallback((id: string) => {
    setStatusUpdatingIds((prev) => new Set(prev).add(id))
  }, [])

  const clearStatusUpdating = useCallback((id: string) => {
    setStatusUpdatingIds((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }, [])

  return (
    <div className="rs-panel rs-session-cv-panel">
      {!readOnly && visibleSelectedCount > 0 && (
        <div className="rs-table-toolbar border-b border-slate-100 dark:border-[#222E42] bg-emerald-50/40 dark:bg-emerald-950/20 px-5 py-2.5 flex items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              Đã chọn{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {visibleSelectedCount}
              </strong>{' '}
              hồ sơ:
            </span>
            <button
              type="button"
              onClick={() => {
                if (selectedCvs.length > 0) onOpenStatusModal(selectedCvs)
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-xs transition cursor-pointer"
            >
              Chuyển trạng thái ({visibleSelectedCount})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1 py-1 transition cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      <div className="rs-table-container overflow-x-auto">
        <table className="rs-data-table rs-session-cv-table w-full">
          <thead>
            <tr>
              {!readOnly && (
                <th className="rs-session-cv-col-select">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                    aria-label="Chọn tất cả hồ sơ"
                    className="rs-session-cv-checkbox"
                  />
                </th>
              )}
              <SortableTh
                tableStyle="rs"
                className="rs-session-cv-col-candidate"
                field="candidate_full_name"
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
              >
                Họ và tên ứng viên
              </SortableTh>
              <SortableTh
                tableStyle="rs"
                align="center"
                field="total_months_of_experience"
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
                className="rs-session-cv-col-experience"
              >
                Kinh nghiệm
              </SortableTh>
              <SortableTh
                tableStyle="rs"
                className="rs-session-cv-col-summary rs-sortable-th--static"
              >
                Tóm tắt
              </SortableTh>
              <SortableTh
                tableStyle="rs"
                align="center"
                field={metricSortField}
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
                className="rs-session-cv-col-metric"
              >
                {sortField === 'jd_cv_similarity'
                  ? 'Độ khớp JD (AI)'
                  : 'Điểm đánh giá'}
              </SortableTh>
              <SortableTh
                tableStyle="rs"
                align="center"
                className="rs-session-cv-col-processing rs-sortable-th--static"
              >
                Trạng thái xử lý (AI)
              </SortableTh>
              <SortableTh
                tableStyle="rs"
                align="center"
                className="rs-session-cv-col-pipeline"
              >
                Vòng tuyển dụng
              </SortableTh>
            </tr>
          </thead>
          <tbody>
            {loadingCvs ? (
              <tr>
                <td colSpan={emptyColSpan}>
                  <div className="rs-empty-state py-12 text-center">
                    <div className="rs-empty-state-icon text-3xl mb-2">⏳</div>
                    <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                      Đang tải...
                    </h3>
                  </div>
                </td>
              </tr>
            ) : cvs.length === 0 ? (
              <tr>
                <td colSpan={emptyColSpan}>
                  <div className="rs-empty-state py-12 text-center">
                    <div className="rs-empty-state-icon text-3xl mb-2">📄</div>
                    <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                      Không có hồ sơ phù hợp
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Thử đổi từ khóa hoặc bộ lọc.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              cvs.map((cv) => (
                <SessionCvTableRow
                  key={cv.id}
                  cv={cv}
                  sortField={sortField}
                  readOnly={readOnly}
                  statusStage={statusStage}
                  isSelected={selectedIds.has(cv.id)}
                  isStatusUpdating={statusUpdatingIds.has(cv.id)}
                  onToggleSelect={toggleSelectRow}
                  onOpenCv={onOpenCvModal}
                  onOpenScore={onOpenScoreModal}
                  onOpenJdMatch={onOpenJdMatchModal}
                  onOpenOcrReview={onOpenOcrReview}
                  onOpenStatusModal={onOpenStatusModal}
                  onCvStatusChange={onCvStatusChange}
                  onStatusUpdateStart={markStatusUpdating}
                  onStatusUpdateEnd={clearStatusUpdating}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination
        page={page}
        pageSize={pageSize}
        total={totalCvs}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        label="hồ sơ"
      />
    </div>
  )
}