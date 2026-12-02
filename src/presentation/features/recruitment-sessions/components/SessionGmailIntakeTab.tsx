import { useCallback, useEffect, useState, type FC } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import {
  type RecruitmentSession,
  type SessionCvItem,
} from '@/domain/models/RecruitmentSession'
import { extractApiErrorMessage } from '@/presentation/features/email-templates/utils/renderTemplateBadges'
import CVFileViewerModal from '@/presentation/features/cv/components/CVFileViewerModal'
import { toast } from 'sonner'

type IntakeStatusFilter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'

interface SessionGmailIntakeTabProps {
  session: RecruitmentSession
  canDecide: boolean
  disabledReason?: string
  refreshKey?: number
  onDecisionSuccess: (counts?: {
    hired_count: number
    pending_cv_count: number
    total_cv_count: number
  }) => void
}

function formatReceivedAt(iso?: string | null): string {
  if (!iso) return '--'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export const SessionGmailIntakeTab: FC<SessionGmailIntakeTabProps> = ({
  session,
  canDecide,
  disabledReason,
  refreshKey = 0,
  onDecisionSuccess,
}) => {
  const { recruitmentSessionRepository } = useRepository()
  const [statusFilter, setStatusFilter] =
    useState<IntakeStatusFilter>('PENDING')
  const [searchTerm, setSearchTerm] = useState('')
  const [items, setItems] = useState<SessionCvItem[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [processingId, setProcessingId] = useState<string | null>(null)

  // File preview modal state
  const [previewFile, setPreviewFile] = useState<{
    name: string
    url: string
  } | null>(null)
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null)

  // Invalid / reject reason modal state
  const [rejectTarget, setRejectTarget] = useState<SessionCvItem | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const fetchItems = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      setErrorMsg(null)
      try {
        const res = await recruitmentSessionRepository.listCvs(
          session.id,
          {
            status: statusFilter === 'ALL' ? undefined : statusFilter,
            search: searchTerm.trim() || undefined,
          },
          signal,
        )
        if (!signal?.aborted) {
          setItems(res.items || [])
        }
      } catch (err: unknown) {
        if (signal?.aborted) return
        setErrorMsg(
          extractApiErrorMessage(err, 'Không thể tải danh sách CV nhận từ Gmail.'),
        )
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [recruitmentSessionRepository, session.id, statusFilter, searchTerm],
  )

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      void fetchItems(controller.signal)
    }, 150)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [fetchItems, refreshKey])

  // Revoke object URL when closing preview
  const closePreview = () => {
    if (previewFile?.url.startsWith('blob:')) {
      URL.revokeObjectURL(previewFile.url)
    }
    setPreviewFile(null)
  }

  const handleViewFile = async (item: SessionCvItem) => {
    setLoadingFileId(item.id)
    try {
      const blob = await recruitmentSessionRepository.downloadCvFile(
        session.id,
        item.id,
      )
      const url = URL.createObjectURL(blob)
      setPreviewFile({
        name: item.file_name || `CV_${item.full_name}.pdf`,
        url,
      })
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể tải tệp CV gốc của ứng viên.'),
      )
    } finally {
      setLoadingFileId(null)
    }
  }

  const handleApprove = async (item: SessionCvItem) => {
    if (!canDecide) return
    setProcessingId(item.id)
    try {
      const res = await recruitmentSessionRepository.decideCv(
        session.id,
        item.id,
        { action: 'approve' },
      )
      toast.success(`Đã tiếp nhận CV của "${item.full_name}" vào phiên.`)
      await fetchItems()
      onDecisionSuccess({
        hired_count: res.hired_count,
        pending_cv_count: res.pending_cv_count,
        total_cv_count: res.total_cv_count,
      })
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Không thể tiếp nhận hồ sơ này.'))
    } finally {
      setProcessingId(null)
    }
  }

  const handleConfirmReject = async () => {
    if (!rejectTarget || !canDecide) return
    setProcessingId(rejectTarget.id)
    try {
      const res = await recruitmentSessionRepository.decideCv(
        session.id,
        rejectTarget.id,
        {
          action: 'reject',
          reason: rejectReason.trim() || 'Hồ sơ không hợp lệ',
        },
      )
      toast.success(
        `Đã đánh dấu không hợp lệ đối với CV của "${rejectTarget.full_name}".`,
      )
      setRejectTarget(null)
      setRejectReason('')
      await fetchItems()
      onDecisionSuccess({
        hired_count: res.hired_count,
        pending_cv_count: res.pending_cv_count,
        total_cv_count: res.total_cv_count,
      })
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể đánh dấu không hợp lệ.'),
      )
    } finally {
      setProcessingId(null)
    }
  }

  const renderStatusPill = (item: SessionCvItem) => {
    if (item.status === 'APPROVED') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
          Đã tiếp nhận
        </span>
      )
    }
    if (item.status === 'REJECTED') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
          Không hợp lệ
        </span>
      )
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
        Chờ tiếp nhận
      </span>
    )
  }

  const filterOptions: Array<{ value: IntakeStatusFilter; label: string }> = [
    { value: 'PENDING', label: 'Chờ tiếp nhận' },
    { value: 'APPROVED', label: 'Đã tiếp nhận' },
    { value: 'REJECTED', label: 'Không hợp lệ' },
    { value: 'ALL', label: 'Tất cả' },
  ]

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                statusFilter === opt.value
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial sm:min-w-[280px]">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm tên ứng viên, email, kỹ năng..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-[#0E1522] px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:border-emerald-600 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void fetchItems()}
            disabled={loading}
            className="shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            Làm mới
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void fetchItems()}
            className="font-semibold underline cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Table */}
      <div className="rs-panel rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="rs-data-table w-full">
            <thead>
              <tr className="bg-slate-50/70 dark:bg-[#101725] border-b border-slate-200/80 dark:border-[#222E42] text-left">
                <th className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300">
                  Ứng viên &amp; Tệp CV
                </th>
                <th className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300">
                  Kinh nghiệm &amp; Kỹ năng
                </th>
                <th className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  Thời gian nhận
                </th>
                <th className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  Trạng thái
                </th>
                <th className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 text-right whitespace-nowrap">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Đang tải danh sách CV nhận từ Gmail...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Không có CV nào từ Gmail trong mục này.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isBusy = processingId === item.id
                  const isLoadingFile = loadingFileId === item.id
                  return (
                    <tr
                      key={item.id}
                      className="border-b border-slate-100 dark:border-[#222E42] hover:bg-slate-50/60 dark:hover:bg-[#161F30]/60 transition"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-xs text-slate-800 dark:text-slate-100">
                          {item.full_name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {[item.email, item.phone !== '--' ? item.phone : null]
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                        {item.file_name && (
                          <div className="mt-1 text-[11px] font-mono text-emerald-700 dark:text-emerald-400 truncate max-w-[260px]">
                            {item.file_name}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                          {item.experience_label || 'Chưa cập nhật'}
                        </div>
                        {item.skills && item.skills.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1 max-w-[280px]">
                            {item.skills.slice(0, 3).map((sk, idx) => (
                              <span
                                key={`${sk}-${idx}`}
                                className="rs-skill-pill"
                                style={{ fontSize: '10px', padding: '1px 7px' }}
                              >
                                {sk}
                              </span>
                            ))}
                            {item.skills.length > 3 && (
                              <span
                                className="rs-skill-pill more"
                                style={{ fontSize: '10px' }}
                              >
                                +{item.skills.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatReceivedAt(item.imported_at)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {renderStatusPill(item)}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isLoadingFile}
                            onClick={() => void handleViewFile(item)}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
                          >
                            {isLoadingFile ? 'Đang mở...' : 'Xem CV'}
                          </button>

                          {item.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                disabled={!canDecide || isBusy}
                                title={
                                  !canDecide
                                    ? disabledReason ||
                                      'Chỉ HR phụ trách phiên đang mở mới được tiếp nhận CV'
                                    : 'Tiếp nhận CV vào phiên tuyển dụng'
                                }
                                onClick={() => void handleApprove(item)}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                {isBusy ? 'Đang xử lý...' : 'Tiếp nhận'}
                              </button>

                              <button
                                type="button"
                                disabled={!canDecide || isBusy}
                                title={
                                  !canDecide
                                    ? disabledReason ||
                                      'Chỉ HR phụ trách phiên đang mở mới được đánh dấu không hợp lệ'
                                    : 'Đánh dấu CV không hợp lệ'
                                }
                                onClick={() => {
                                  setRejectTarget(item)
                                  setRejectReason('')
                                }}
                                className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                Không hợp lệ
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => {
            if (!processingId) setRejectTarget(null)
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Đánh dấu CV không hợp lệ
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Ứng viên: <strong>{rejectTarget.full_name}</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(processingId)}
                onClick={() => setRejectTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="gmail-intake-reject-reason"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Lý do không hợp lệ
              </label>
              <textarea
                id="gmail-intake-reject-reason"
                rows={3}
                maxLength={500}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="VD: Không phải file CV, gửi nhầm vị trí, tệp lỗi không đọc được..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-[#0E1522] p-3 text-xs text-slate-800 dark:text-slate-100 focus:border-rose-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={Boolean(processingId)}
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={Boolean(processingId)}
                onClick={() => void handleConfirmReject()}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                {processingId ? 'Đang lưu...' : 'Xác nhận không hợp lệ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean PDF / Image Viewer Modal */}
      {previewFile && (
        <CVFileViewerModal
          isOpen={Boolean(previewFile)}
          onClose={closePreview}
          fileName={previewFile.name}
          fileUrl={previewFile.url}
        />
      )}
    </div>
  )
}
