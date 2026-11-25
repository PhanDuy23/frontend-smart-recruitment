import { useState, useEffect, type FC } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import { useRepository } from '@/di/RepositoriesProvider'
import { parseOfferDetails, serializeOfferDetails, type OfferDetails } from '../helpers'
import { toast } from 'sonner'

export interface SetOfferModalProps {
  isOpen: boolean
  onClose: () => void
  cv: CVDetail | null
  onSuccess?: (newNote: string) => void
}

export const SetOfferModal: FC<SetOfferModalProps> = ({
  isOpen,
  onClose,
  cv,
  onSuccess,
}) => {
  const { cvRepository } = useRepository()
  const [salary, setSalary] = useState('')
  const [startDate, setStartDate] = useState('')
  const [deadline, setDeadline] = useState('')
  const [status, setStatus] = useState<OfferDetails['status']>('OFFER_SET')
  const [note, setNote] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen && cv) {
      const details = parseOfferDetails(cv.note)
      setSalary(details.salary || '')
      setStartDate(details.startDate || '')
      setDeadline(details.deadline || '')
      setStatus(details.status === 'PENDING_OFFER' ? 'OFFER_SET' : details.status)
      setNote(details.note || '')
    }
  }, [isOpen, cv])

  if (!isOpen || !cv) return null

  const candidateName = cv.candidate?.full_name || cv.title || 'Ứng viên'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!salary.trim()) {
      toast.error('Vui lòng nhập mức thu nhập / lương đề xuất.')
      return
    }

    setIsSubmitting(true)
    try {
      const serialized = serializeOfferDetails({
        salary: salary.trim(),
        startDate: startDate.trim(),
        deadline: deadline.trim(),
        status,
        note: note.trim(),
      })

      await cvRepository.updateCvNote(cv.id, serialized)
      toast.success(`Đã lưu thông tin Offer cho ứng viên "${candidateName}".`)
      onSuccess?.(serialized)
      onClose()
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Không thể lưu thông tin Offer.'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-[#222E42] dark:bg-[#131926]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
              💼
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                Thiết lập Offer nhận việc
              </h3>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                Ứng viên: <span className="font-semibold text-stone-800 dark:text-slate-200">{candidateName}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Mức lương / Thu nhập */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
              Mức lương / Thu nhập đề xuất <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              placeholder="VD: 25.000.000 VNĐ (Gross) hoặc Thỏa thuận"
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Ngày bắt đầu làm việc */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Ngày bắt đầu làm việc (Start date)
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer"
              />
            </div>

            {/* Hạn phản hồi Offer */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Hạn chót phản hồi (Deadline)
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer"
              />
            </div>
          </div>

          {/* Trạng thái Offer */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
              Trạng thái Offer
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer"
            >
              <option value="OFFER_SET">Đã thiết lập Offer (Chờ gửi mail)</option>
              <option value="OFFER_SENT">Đã gửi thư Offer</option>
              <option value="ACCEPTED">Ứng viên đã đồng ý nhận việc (Tiếp nhận)</option>
              <option value="REJECTED">Ứng viên từ chối Offer</option>
            </select>
          </div>

          {/* Ghi chú thêm */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
              Ghi chú nội bộ
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Thử việc 2 tháng 85% lương, phụ cấp ăn trưa 1tr/tháng..."
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500"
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
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu thông tin Offer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
