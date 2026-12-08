import { type FC } from 'react'
import { Link } from '@tanstack/react-router'
import { getCvLevelLabel, type CVDetail } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { DataTablePagination } from '@/presentation/components/table'
import {
  type OfferCandidateRow,
  type OfferRecordStatus,
} from '@/domain/models/Offer'

export interface OfferTableProps {
  rows: OfferCandidateRow[]
  totalItems: number
  loading: boolean
  selectedSessionId: string
  hasAnyCandidates: boolean
  sessionMap: Map<string, RecruitmentSession>
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  onViewCv: (cv: CVDetail) => void
  onOpenSetOffer: (row: OfferCandidateRow) => void
  onOpenSendEmail?: (row: OfferCandidateRow) => void
  onOpenChangeStatus: (cv: CVDetail) => void
  onClearFilter: () => void
  readOnly?: boolean
}

function renderOfferStatusBadge(status: OfferRecordStatus) {
  switch (status) {
    case 'ACCEPTED':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Đã tiếp nhận việc
        </span>
      )
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          Từ chối Offer
        </span>
      )
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
          Đã hủy Offer
        </span>
      )
    case 'OFFER_SENT':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
          Đã gửi thư Offer
        </span>
      )
    case 'OFFER_SET':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
          Đã có Offer (Chờ gửi)
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700 dark:border-purple-900/60 dark:bg-purple-950/40 dark:text-purple-300">
          <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
          Chờ thiết lập Offer
        </span>
      )
  }
}

export const OfferTable: FC<OfferTableProps> = ({
  rows,
  totalItems,
  loading,
  selectedSessionId,
  hasAnyCandidates,
  sessionMap,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onViewCv,
  onOpenSetOffer,
  onOpenChangeStatus,
  onClearFilter,
  readOnly = false,
}) => {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
        <p className="mt-3 text-xs font-medium text-stone-500 dark:text-slate-400">
          Đang tải danh sách ứng viên Offer &amp; Tiếp nhận...
        </p>
      </div>
    )
  }

  if (!selectedSessionId) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
        <h3 className="text-base font-bold text-stone-800 dark:text-white">
          Vui lòng chọn phiên tuyển dụng
        </h3>
        <p className="mt-1.5 max-w-md text-xs text-stone-500 dark:text-slate-400">
          Hãy chọn một phiên tuyển dụng từ danh sách ở trên để tải danh sách các
          ứng viên đạt phỏng vấn và quản lý quy trình gửi Offer nhận việc.
        </p>
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
        <h3 className="text-base font-bold text-stone-800 dark:text-white">
          {!hasAnyCandidates
            ? 'Chưa có ứng viên nào đạt phỏng vấn ở phiên tuyển dụng này'
            : 'Không tìm thấy ứng viên phù hợp với bộ lọc'}
        </h3>
        <p className="mt-1 max-w-md text-xs text-stone-500 dark:text-slate-400">
          {!hasAnyCandidates
            ? 'Sau khi ứng viên hoàn thành phỏng vấn và được chuyển trạng thái "Đạt phỏng vấn", ứng viên sẽ xuất hiện tại đây để HR thiết lập và gửi Offer.'
            : 'Thử xóa từ khóa tìm kiếm hoặc chuyển sang trạng thái khác.'}
        </p>
        {!hasAnyCandidates ? (
          <Link
            to="/dashboard"
            search={{ section: 'interviews' }}
            className="rs-btn rs-btn-primary mt-5"
            style={{ fontSize: '12px', padding: '8px 16px' }}
          >
            Tới Quản lý lịch phỏng vấn
          </Link>
        ) : (
          <button
            type="button"
            onClick={onClearFilter}
            className="rs-btn rs-btn-secondary mt-4"
          >
            Xóa bộ lọc
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-900 dark:border-slate-800 dark:bg-slate-800/40 dark:text-white">
              <th className="py-3 px-4">Ứng viên</th>
              <th className="py-3 px-4">Vị trí &amp; Phiên tuyển dụng</th>
              <th className="py-3 px-4">Trạng thái Offer</th>
              <th className="py-3 px-4">Thông tin Offer</th>
              <th className="py-3 px-4">Ghi chú / Lý do</th>
              {!readOnly && <th className="py-3 px-4 text-right">Hành động</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
            {rows.map((row) => {
              const { cv, offer } = row
              const candidate = offer?.candidate || cv.candidate
              const session = cv.recruitment_session_id
                ? sessionMap.get(cv.recruitment_session_id)
                : null
              const sessionLabel = session
                ? `#${session.intake_code || session.jd_role || 'Phiên'}`
                : null
              const status: OfferRecordStatus = offer?.status ?? 'PENDING_OFFER'

              return (
                <tr
                  key={cv.id}
                  className="transition-colors hover:bg-stone-50/80 dark:hover:bg-slate-800/30"
                >
                  {/* 1. Candidate Info */}
                  <td
                    className="py-3.5 px-4 cursor-pointer group/cand"
                    onClick={() => onViewCv(cv)}
                    title="Nhấp để xem chi tiết hồ sơ ứng viên"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-stone-900 group-hover/cand:text-emerald-600 dark:text-white dark:group-hover/cand:text-emerald-400 text-left truncate block transition-colors">
                        {candidate?.full_name || 'Ứng viên'}
                      </span>
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 group-hover/cand:text-stone-700 dark:text-slate-400 dark:group-hover/cand:text-slate-300 transition-colors">
                        {candidate?.email && <span>{candidate.email}</span>}
                        {candidate?.phone_number && (
                          <span>• {candidate.phone_number}</span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* 2. Position & Session */}
                  <td
                    className="py-3.5 px-4 cursor-pointer group/pos"
                    onClick={() => onViewCv(cv)}
                    title="Nhấp để xem chi tiết hồ sơ ứng viên"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-stone-800 group-hover/pos:text-emerald-600 dark:text-slate-200 dark:group-hover/pos:text-emerald-400 transition-colors">
                        {cv.title || session?.jd_role || 'Vị trí chưa cập nhật'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sessionLabel && (
                          <span
                            className="inline-flex items-center rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            title={session?.jd_role || undefined}
                          >
                            {sessionLabel}
                          </span>
                        )}
                        {getCvLevelLabel(cv) && (
                          <span className="inline-flex items-center rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300">
                            {getCvLevelLabel(cv)}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* 3. Offer Status Badge */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {renderOfferStatusBadge(status)}
                  </td>

                  {/* 4. Offer Information */}
                  <td className="py-3.5 px-4">
                    {offer &&
                    (offer.salary_amount ||
                      offer.start_date ||
                      offer.contract_type) ? (
                      <div className="space-y-0.5 text-xs">
                        {offer.salary_amount && (
                          <p className="font-bold text-emerald-700 dark:text-emerald-400">
                            {offer.salary_amount}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 dark:text-slate-400">
                          {offer.start_date && (
                            <span>Bắt đầu: {offer.start_date}</span>
                          )}
                          {offer.deadline && (
                            <span>• Hạn: {offer.deadline}</span>
                          )}
                        </div>
                        {(offer.contract_type || offer.work_location) && (
                          <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 dark:text-slate-400">
                            {offer.contract_type && (
                              <span>{offer.contract_type}</span>
                            )}
                            {offer.work_location && (
                              <span>• {offer.work_location}</span>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-stone-400 dark:text-slate-500 italic">
                        Chưa thiết lập thông tin Offer
                      </span>
                    )}
                  </td>

                  {/* 5. Note / Rejection Reason */}
                  <td className="py-3.5 px-4 max-w-xs">
                    {offer?.rejection_reason ? (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 line-clamp-2">
                        Lý do từ chối: {offer.rejection_reason}
                      </p>
                    ) : offer?.note ? (
                      <p className="text-[11px] text-stone-600 dark:text-slate-300 line-clamp-2">
                        {offer.note}
                      </p>
                    ) : (
                      <span className="text-[11px] text-stone-400 dark:text-slate-500 italic">
                        -
                      </span>
                    )}
                  </td>

                  {/* 6. Action Buttons (HR / HR Manager only) */}
                  {!readOnly && (
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenSetOffer(row)}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 shadow-xs hover:border-emerald-600 hover:text-emerald-600 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-400 transition cursor-pointer"
                          title={
                            offer
                              ? 'Xem / Cập nhật Offer'
                              : 'Thiết lập Offer nhận việc'
                          }
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                            />
                          </svg>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenChangeStatus(cv)}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 dark:hover:bg-emerald-900/50 transition cursor-pointer shadow-xs"
                          title="Chuyển trạng thái hồ sơ"
                        >
                          <svg
                            className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                            viewBox="0 0 24 24"
                            fill="none"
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
                      </div>
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <DataTablePagination
        page={page}
        pageSize={pageSize}
        total={totalItems}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        label="ứng viên"
      />
    </div>
  )
}
