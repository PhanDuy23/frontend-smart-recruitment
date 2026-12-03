import { useState, type FC } from 'react'
import {
  type CVDetail,
  type CvSortField,
  type SortOrder,
} from '@/domain/models/CV'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import { formatExperienceYears } from '@/shared/experience'
import {
  PROCESSING_STATUS_LABELS,
  PROCESSING_STYLES,
  formatDateTime,
} from '@/presentation/features/cv/cvHelpers'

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
  onOpenOcrReview?: (cv: CVDetail) => void
  onOpenStatusModal: (cvs: CVDetail[]) => void
  onApproveCv?: (cv: CVDetail) => void
  onRejectCv?: (cv: CVDetail) => void
  onSendEmail?: (cv: CVDetail) => void
  onBatchApprove?: (cvs: CVDetail[]) => void
  onBatchReject?: (cvs: CVDetail[]) => void
  readOnly?: boolean
}

export const renderCvStatusBadge = (status?: string) => {
  switch ((status || '').toUpperCase()) {
    case 'CV_PASSED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
          ✓ Đạt vòng CV
        </span>
      )
    case 'CV_FAILED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
          ✕ Không đạt vòng CV
        </span>
      )
    case 'INTERVIEW_PASSED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800">
          ★ Đạt phỏng vấn
        </span>
      )
    case 'INTERVIEW_FAILED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
          ✕ Không đạt phỏng vấn
        </span>
      )
    case 'HIRED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800">
          ✓ Đã tuyển
        </span>
      )
    case 'ACTIVE':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800">
          ● Đang xử lý
        </span>
      )
    case 'ARCHIVED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
          Lưu trữ
        </span>
      )
    case 'DRAFT':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
          Bản nháp
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
          Chờ xử lý
        </span>
      )
  }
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
  onOpenOcrReview,
  onOpenStatusModal,
  readOnly = false,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const isAllSelected =
    cvs.length > 0 && cvs.every((c) => selectedIds.has(c.id))

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(cvs.map((c) => c.id)))
    }
  }

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const selectedCvs = cvs.filter((c) => selectedIds.has(c.id))

  return (
    <div className="rs-panel rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs">
      {/* Batch Actions Bar (only when CVs are selected) */}
      {!readOnly && selectedIds.size > 0 && (
        <div className="rs-table-toolbar border-b border-slate-100 dark:border-[#222E42] bg-emerald-50/40 dark:bg-emerald-950/20 px-5 py-2.5 flex items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              Đã chọn <strong className="text-emerald-600 dark:text-emerald-400">{selectedIds.size}</strong> hồ sơ:
            </span>
            <button
              type="button"
              onClick={() => {
                if (selectedCvs.length > 0) {
                  onOpenStatusModal(selectedCvs)
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-xs transition cursor-pointer"
              title="Chuyển trạng thái cho các hồ sơ đã chọn"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-12L21 7.5m0 0L16.5 12M21 7.5H7.5" />
              </svg>
              Chuyển trạng thái ({selectedIds.size})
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

      {/* CV Data Table */}
      <div className="rs-table-container overflow-x-auto">
        <table className="rs-data-table w-full">
          <thead>
            <tr className="bg-slate-50/70 dark:bg-[#101725] border-b border-slate-200/80 dark:border-[#222E42]">
              {!readOnly && (
                <th className="w-10 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                    aria-label="Chọn tất cả hồ sơ"
                    title="Chọn tất cả hồ sơ"
                    className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                </th>
              )}
              <SortableTh
                field="candidate_full_name"
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
              >
                Họ và tên ứng viên
              </SortableTh>
              <SortableTh
                field="total_months_of_experience"
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
              >
                Kinh nghiệm
              </SortableTh>
              <SortableTh>Kỹ năng nổi bật</SortableTh>
              <SortableTh
                field="jd_cv_similarity"
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
              >
                Độ khớp JD (AI Match)
              </SortableTh>
              <SortableTh
                field="created_at"
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
                style={{ minWidth: '145px', whiteSpace: 'nowrap' }}
              >
                Trạng thái xử lý
              </SortableTh>
              <SortableTh style={{ minWidth: '155px', whiteSpace: 'nowrap' }}>
                Trạng thái hồ sơ
              </SortableTh>
              {!readOnly && (
                <SortableTh
                  align="center"
                  style={{ minWidth: '140px', textAlign: 'center', whiteSpace: 'nowrap' }}
                >
                  Thao tác
                </SortableTh>
              )}
            </tr>
          </thead>
          <tbody>
            {loadingCvs ? (
              <tr>
                <td colSpan={readOnly ? 6 : 8}>
                  <div className="rs-empty-state py-12 text-center">
                    <div className="rs-empty-state-icon text-3xl mb-2">⏳</div>
                    <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                      Đang tải danh sách hồ sơ ứng tuyển...
                    </h3>
                  </div>
                </td>
              </tr>
            ) : cvs.length === 0 ? (
              <tr>
                <td colSpan={readOnly ? 6 : 8}>
                  <div className="rs-empty-state py-12 text-center">
                    <div className="rs-empty-state-icon text-3xl mb-2">📄</div>
                    <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                      Chưa có hồ sơ ứng tuyển nào khớp bộ lọc
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Hãy thử đổi từ khóa tìm kiếm hoặc điều chỉnh bộ lọc ở trên.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              cvs.map((cv) => {
                const fullName =
                  cv.candidate?.full_name?.trim() ||
                  cv.title ||
                  'Chưa cập nhật tên'
                const contactSubtitle = [
                  cv.candidate?.email,
                  cv.candidate?.phone_number,
                ]
                  .filter(Boolean)
                  .join(' • ')

                const expText =
                  cv.total_months_of_experience != null
                    ? formatExperienceYears(cv.total_months_of_experience)
                    : cv.total_years_of_experience != null
                      ? formatExperienceYears(
                          Math.round(Number(cv.total_years_of_experience) * 12),
                        )
                      : 'Chưa cập nhật'

                const displaySkills = (cv.skills || [])
                  .filter((s) => s.skill_type !== 'SOFT')
                  .map((s) => s.name)

                const matchScore = cv.jd_match?.score
                const scorePercent =
                  matchScore !== null && matchScore !== undefined
                    ? Math.round(matchScore * 100)
                    : null

                const matchBadgeCls =
                  scorePercent !== null
                    ? scorePercent >= 70
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : scorePercent >= 40
                        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                        : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                    : ''

                const procStatus = cv.processing_status || 'pending'
                const procLabel =
                  PROCESSING_STATUS_LABELS[
                    procStatus as keyof typeof PROCESSING_STATUS_LABELS
                  ] || procStatus
                const procStyle =
                  PROCESSING_STYLES[procStatus] ||
                  'bg-slate-100 text-slate-600 border-slate-200'

                const isSelected = selectedIds.has(cv.id)
                const isReviewRequired =
                  procStatus?.toLowerCase() === 'review_required' ||
                  cv.files?.some(
                    (f) =>
                      f.processing_status?.toLowerCase() === 'review_required',
                  )

                return (
                  <tr
                    key={cv.id}
                    onClick={() => {
                      if (!readOnly && isReviewRequired && onOpenOcrReview) {
                        onOpenOcrReview(cv)
                      } else {
                        onOpenCvModal(cv)
                      }
                    }}
                    title={
                      !readOnly && isReviewRequired
                        ? 'Hồ sơ này cần kiểm tra văn bản OCR. Bấm để duyệt!'
                        : 'Bấm để xem chi tiết hồ sơ ứng viên'
                    }
                    className={`group border-b border-slate-100 dark:border-[#222E42] hover:bg-emerald-50/20 dark:hover:bg-[#161F30]/80 cursor-pointer transition ${
                      isSelected
                        ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                        : isReviewRequired
                          ? 'bg-amber-50/30 dark:bg-amber-950/10'
                          : ''
                    }`}
                  >
                    {!readOnly && (
                      <td
                        className="w-10 px-3 py-3 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(cv.id)}
                          aria-label={`Chọn hồ sơ ${fullName}`}
                          className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                      </td>
                    )}
                    <td>
                      <div className="font-semibold text-slate-800 dark:text-slate-100 text-xs group-hover:text-emerald-600 dark:group-hover:text-emerald-400 group-hover:underline transition-colors inline-flex items-center gap-1">
                        <span>{fullName}</span>
                        <svg
                          className="w-3 h-3 opacity-0 group-hover:opacity-100 text-emerald-600 dark:text-emerald-400 transition-opacity shrink-0"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                          />
                        </svg>
                      </div>
                      {contactSubtitle && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {contactSubtitle}
                        </div>
                      )}
                      {cv.interview_schedule && (
                        <div className="mt-1">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/60">
                            📅 {formatDateTime(cv.interview_schedule)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="text-slate-700 dark:text-slate-300 font-medium text-xs">
                        {expText}
                      </span>
                    </td>
                    <td>
                      {displaySkills.length > 0 ? (
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '4px',
                            maxWidth: '300px',
                          }}
                        >
                          {displaySkills.slice(0, 3).map((sk, idx) => (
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
                          {displaySkills.length > 3 && (
                            <span
                              className="rs-skill-pill more"
                              style={{ fontSize: '10px' }}
                            >
                              +{displaySkills.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">
                          Chưa có kỹ năng
                        </span>
                      )}
                    </td>
                    <td>
                      {scorePercent !== null ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${matchBadgeCls}`}
                        >
                          🎯 {scorePercent}% Match
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400 italic">
                          --
                        </span>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {isReviewRequired && !readOnly ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onOpenOcrReview?.(cv)
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer shadow-xs transition"
                          title="Bấm để kiểm tra và duyệt văn bản OCR"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                          🔍 Cần kiểm tra
                        </button>
                      ) : (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${procStyle}`}
                        >
                          {procLabel}
                        </span>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {renderCvStatusBadge(cv.status)}
                    </td>
                    {!readOnly && (
                      <td
                        style={{ textAlign: 'center', whiteSpace: 'nowrap' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenStatusModal([cv])}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 dark:hover:bg-emerald-900/50 transition cursor-pointer shadow-xs"
                          title="Chuyển trạng thái hồ sơ"
                        >
                          <svg
                            className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2.2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-12L21 7.5m0 0L16.5 12M21 7.5H7.5"
                            />
                          </svg>
                        </button>
                      </td>
                    )}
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
        total={totalCvs}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        label="hồ sơ"
      />
    </div>
  )
}
