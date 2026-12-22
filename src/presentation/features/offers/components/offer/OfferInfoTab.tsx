// Tab nhập thông tin lương, ngày nhận việc và phúc lợi trong SetOfferModal.
import type { FC } from 'react'
import type { OfferRecordStatus } from '../../helpers'

export interface OfferInfoTabProps {
  terminal: boolean
  isSubmitting: boolean
  salary: string
  salaryCurrency: string
  startDate: string
  deadline: string
  contractType: string
  probationPeriod: string
  workLocation: string
  status: OfferRecordStatus
  rejectionReason: string
  note: string
  availableStatusOptions: Array<{ value: OfferRecordStatus; label: string }>
  onChangeSalary: (v: string) => void
  onChangeSalaryCurrency: (v: string) => void
  onChangeStartDate: (v: string) => void
  onChangeDeadline: (v: string) => void
  onChangeContractType: (v: string) => void
  onChangeProbationPeriod: (v: string) => void
  onChangeWorkLocation: (v: string) => void
  onChangeStatus: (v: OfferRecordStatus) => void
  onChangeRejectionReason: (v: string) => void
  onChangeNote: (v: string) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export const OfferInfoTab: FC<OfferInfoTabProps> = ({
  terminal,
  isSubmitting,
  salary,
  salaryCurrency,
  startDate,
  deadline,
  contractType,
  probationPeriod,
  workLocation,
  status,
  rejectionReason,
  note,
  availableStatusOptions,
  onChangeSalary,
  onChangeSalaryCurrency,
  onChangeStartDate,
  onChangeDeadline,
  onChangeContractType,
  onChangeProbationPeriod,
  onChangeWorkLocation,
  onChangeStatus,
  onChangeRejectionReason,
  onChangeNote,
  onClose,
  onSubmit,
}) => {
  return (
    <form
      onSubmit={onSubmit}
      className="p-6 space-y-4 max-h-[75vh] overflow-y-auto"
    >
      {terminal && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
          Offer đã ở trạng thái kết thúc và không thể chỉnh sửa thêm.
        </div>
      )}

      {/* Mức lương / Thu nhập + Tiền tệ */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-3">
          <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
            Mức lương / Thu nhập đề xuất{' '}
            <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            disabled={terminal}
            value={salary}
            onChange={(e) => onChangeSalary(e.target.value)}
            placeholder="VD: 25,000,000 VND (Gross)"
            className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
            Đơn vị tiền tệ
          </label>
          <select
            value={salaryCurrency}
            disabled={terminal}
            onChange={(e) => onChangeSalaryCurrency(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
          >
            <option value="VND">VND</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Ngày bắt đầu làm việc */}
        <div>
          <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
            Ngày bắt đầu làm việc
          </label>
          <input
            type="date"
            disabled={terminal}
            value={startDate}
            onChange={(e) => onChangeStartDate(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
          />
        </div>

        {/* Hạn phản hồi Offer */}
        <div>
          <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
            Hạn chót phản hồi
          </label>
          <input
            type="date"
            disabled={terminal}
            value={deadline}
            onChange={(e) => onChangeDeadline(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
            Loại hợp đồng
          </label>
          <select
            value={contractType}
            disabled={terminal}
            onChange={(e) => onChangeContractType(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
          >
            <option value="">Chọn loại hợp đồng...</option>
            <option value="Chính thức">Chính thức</option>
            <option value="Thử việc">Thử việc</option>
            <option value="Thời vụ">Thời vụ</option>
            <option value="Hợp đồng dịch vụ">Hợp đồng dịch vụ</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
            Chế độ thử việc
          </label>
          <input
            type="text"
            disabled={terminal}
            value={probationPeriod}
            onChange={(e) => onChangeProbationPeriod(e.target.value)}
            placeholder="VD: 2 tháng, 85% lương"
            className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-60"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
          Địa điểm làm việc
        </label>
        <input
          type="text"
          disabled={terminal}
          value={workLocation}
          onChange={(e) => onChangeWorkLocation(e.target.value)}
          placeholder="VD: Tòa nhà Lotte, Cầu Giấy, Hà Nội"
          className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-60"
        />
      </div>

      {/* Trạng thái Offer */}
      <div>
        <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
          Trạng thái Offer
        </label>
        <select
          value={status}
          disabled={terminal}
          onChange={(e) => onChangeStatus(e.target.value as OfferRecordStatus)}
          className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer disabled:opacity-60"
        >
          {availableStatusOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {status === 'REJECTED' && (
        <div>
          <label className="block text-xs font-semibold text-rose-700 dark:text-rose-300 mb-1">
            Lý do ứng viên từ chối Offer <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={2}
            required
            disabled={terminal}
            value={rejectionReason}
            onChange={(e) => onChangeRejectionReason(e.target.value)}
            placeholder="VD: Ứng viên nhận được đề nghị khác phù hợp hơn..."
            className="w-full rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-[#182234] px-3.5 py-2 text-xs text-stone-800 dark:text-slate-100 placeholder-stone-400 focus:border-rose-500 focus:outline-none disabled:opacity-60"
          />
        </div>
      )}

      {/* Ghi chú thêm */}
      <div>
        <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
          Ghi chú nội bộ
        </label>
        <textarea
          rows={3}
          disabled={terminal}
          value={note}
          onChange={(e) => onChangeNote(e.target.value)}
          placeholder="VD: Phụ cấp ăn trưa 1tr/tháng, review lương 2 lần/năm..."
          className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-60"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-100 dark:border-slate-800">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
        >
          {terminal ? 'Đóng' : 'Hủy'}
        </button>
        {!terminal && (
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? 'Đang lưu...' : 'Lưu'}
          </button>
        )}
      </div>
    </form>
  )
}
