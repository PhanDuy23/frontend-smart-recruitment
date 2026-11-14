import { useState, type FC, type MouseEvent } from 'react'
import {
  type CVDetail,
  type CvSortField,
  type SortOrder,
} from '@/domain/models/CV'
import { type ScreeningStatus } from '@/domain/models/CandidateEmail'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import { formatExperienceYears } from '@/shared/experience'
import {
  PROCESSING_STATUS_LABELS,
  PROCESSING_STYLES,
  formatDateTime,
} from '@/presentation/features/cv/cvHelpers'
import { useRepository } from '@/di/RepositoriesProvider'
import { toast } from 'sonner'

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
  onApproveCv?: (cv: CVDetail) => void
  onRejectCv?: (cv: CVDetail) => void
  onSendEmail?: (cv: CVDetail) => void
  onBatchApprove?: (cvs: CVDetail[]) => void
  onBatchReject?: (cvs: CVDetail[]) => void
  screeningResultMap?: Map<string, ScreeningStatus>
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
  onApproveCv,
  onRejectCv,
  onSendEmail,
  onBatchApprove,
  onBatchReject,
  screeningResultMap,
}) => {
  const { cvRepository } = useRepository()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  const handleDownloadCv = async (cv: CVDetail, e: MouseEvent) => {
    e.stopPropagation()
    setDownloadingId(cv.id)
    try {
      const blob = await cvRepository.downloadCvFile(cv.id)
      const primaryFile = cv.files?.find((f) => f.is_primary) ?? cv.files?.[0]
      const ext = primaryFile?.file_type?.toLowerCase() || 'pdf'
      const fallbackName = `${(cv.candidate?.full_name || 'CV').replace(/\s+/g, '_')}_${cv.id.slice(0, 8)}.${ext}`
      const downloadName = primaryFile?.file_name || fallbackName
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = downloadName
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success('Đã tải tệp CV về máy!')
    } catch (err: any) {
      toast.error('Không thể tải tệp CV.')
    } finally {
      setDownloadingId(null)
    }
  }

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

  const handleBatchApprove = () => {
    if (selectedCvs.length > 0 && onBatchApprove) {
      onBatchApprove(selectedCvs)
    }
  }

  const handleBatchReject = () => {
    if (selectedCvs.length > 0 && onBatchReject) {
      onBatchReject(selectedCvs)
    }
  }

  return (
    <div className="rs-panel rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs">
      {/* Table Toolbar / Counter */}
      <div className="rs-table-toolbar border-b border-slate-100 dark:border-[#222E42] bg-white dark:bg-[#131926] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="rs-table-counter text-xs text-slate-500 dark:text-slate-400">
          Hiển thị{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-100">
            {cvs.length}
          </strong>{' '}
          /{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-100">
            {totalCvs}
          </strong>{' '}
          hồ sơ ứng tuyển
        </div>

        {selectedIds.size > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              Đã chọn <strong className="text-emerald-600 dark:text-emerald-400">{selectedIds.size}</strong> hồ sơ:
            </span>
            <button
              type="button"
              onClick={handleBatchApprove}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
              title="Phê duyệt các hồ sơ đã chọn vào vòng phỏng vấn"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              Duyệt phỏng vấn ({selectedIds.size})
            </button>
            <button
              type="button"
              onClick={handleBatchReject}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50 transition cursor-pointer"
              title="Từ chối các hồ sơ đã chọn"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
              Từ chối ({selectedIds.size})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1 py-1 transition cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        )}
      </div>

      {/* CV Data Table */}
      <div className="rs-table-container overflow-x-auto">
        <table className="rs-data-table w-full">
          <thead>
            <tr className="bg-slate-50/70 dark:bg-[#101725] border-b border-slate-200/80 dark:border-[#222E42]">
              <th className="w-10 px-3 py-3 text-center">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={toggleSelectAll}
                  aria-label="Chọn tất cả hồ sơ"
                  className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
              </th>
              <SortableTh
                field="candidate_full_name"
                currentSortField={sortField}
                sortDirection={sortOrder}
                onSort={(f) => onSort(f as CvSortField)}
              >
                Họ và tên ứng viên
              </SortableTh>
              <SortableTh>Cấp bậc</SortableTh>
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
                style={{ minWidth: '130px', whiteSpace: 'nowrap' }}
              >
                Trạng thái xử lý
              </SortableTh>
              <SortableTh style={{ minWidth: '130px', whiteSpace: 'nowrap' }}>
                Sàng lọc vòng CV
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
                <td colSpan={9}>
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
                <td colSpan={9}>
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
                      if (isReviewRequired && onOpenOcrReview) {
                        onOpenOcrReview(cv)
                      } else {
                        onOpenCvModal(cv)
                      }
                    }}
                    title={
                      isReviewRequired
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
                      <span className="jd-level-badge">
                        {cv.cv_level?.name || 'Chưa phân cấp'}
                      </span>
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
                      {isReviewRequired ? (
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
                      {(() => {
                        const scr = screeningResultMap?.get(cv.id)
                        if (scr === 'PASSED') {
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                              ✓ Đạt vòng CV
                            </span>
                          )
                        }
                        if (scr === 'REJECTED') {
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
                              ✕ Đã từ chối
                            </span>
                          )
                        }
                        return (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                            ⏳ Chờ duyệt
                          </span>
                        )
                      })()}
                    </td>
                    <td
                      style={{ textAlign: 'center', whiteSpace: 'nowrap' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5 justify-center">
                        {(() => {
                          const scr = screeningResultMap?.get(cv.id)
                          if (scr === 'PASSED') {
                            return onSendEmail ? (
                              <button
                                type="button"
                                className="rs-btn-cv-email"
                                onClick={() => onSendEmail(cv)}
                                title="Gửi thư mời phỏng vấn cho ứng viên"
                              >
                                <svg
                                  className="w-3.5 h-3.5"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                  strokeWidth={2}
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                  />
                                </svg>
                                Mời phỏng vấn
                              </button>
                            ) : null
                          }
                          if (scr === 'REJECTED') {
                            return null
                          }
                          return (
                            <>
                              {onApproveCv && (
                                <button
                                  type="button"
                                  className="rs-btn-cv-approve"
                                  onClick={() => onApproveCv(cv)}
                                  title="Phê duyệt hồ sơ vào vòng tạo phỏng vấn"
                                >
                                  <svg
                                    className="w-3.5 h-3.5"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth={2.5}
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M5 13l4 4L19 7"
                                    />
                                  </svg>
                                  Phê duyệt
                                </button>
                              )}
                              {onRejectCv && (
                                <button
                                  type="button"
                                  className="rs-btn-cv-reject"
                                  onClick={() => onRejectCv(cv)}
                                  title="Từ chối hồ sơ ứng viên"
                                >
                                  <svg
                                    className="w-3.5 h-3.5"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth={2.5}
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M6 18L18 6M6 6l12 12"
                                    />
                                  </svg>
                                  Từ chối
                                </button>
                              )}
                            </>
                          )
                        })()}
                        {isReviewRequired && onOpenOcrReview && (
                          <button
                            type="button"
                            onClick={() => onOpenOcrReview(cv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition cursor-pointer"
                            title="Duyệt văn bản OCR cho hồ sơ này"
                          >
                            🔍 Duyệt OCR
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDownloadCv(cv, e)}
                          disabled={downloadingId === cv.id}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-[#222E42] text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-[#1E2638] transition cursor-pointer disabled:opacity-50"
                          title="Tải tệp CV về máy"
                        >
                          <svg
                            className={`w-3.5 h-3.5 ${downloadingId === cv.id ? 'animate-bounce text-emerald-500' : ''}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="rs-btn-cv-view"
                          onClick={() => onOpenCvModal(cv)}
                          title="Xem chi tiết hồ sơ ứng viên"
                        >
                          Chi tiết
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
        total={totalCvs}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        label="hồ sơ"
      />
    </div>
  )
}
