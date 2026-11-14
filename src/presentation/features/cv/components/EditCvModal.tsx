import { useEffect, useState, type FC, type FormEvent } from 'react'
import {
  type CVDetail,
  type PartialUpdateCvPayload,
} from '@/domain/models/CV'
import { useRepository } from '@/di/RepositoriesProvider'
import { toast } from 'sonner'

interface EditCvModalProps {
  isOpen: boolean
  cv: CVDetail | null
  onClose: () => void
  onSuccess: (updated: CVDetail) => void
}

export const EditCvModal: FC<EditCvModalProps> = ({
  isOpen,
  cv,
  onClose,
  onSuccess,
}) => {
  const { cvRepository } = useRepository()

  const [title, setTitle] = useState(cv?.title || '')
  const [summary, setSummary] = useState(cv?.summary || '')
  const [monthsExp, setMonthsExp] = useState<string>(
    cv?.total_months_of_experience != null
      ? String(cv.total_months_of_experience)
      : '',
  )
  const [expectedSalary, setExpectedSalary] = useState<string>(
    cv?.expected_salary != null ? String(cv.expected_salary) : '',
  )
  const [currency, setCurrency] = useState(cv?.currency || 'VND')
  const [availableFrom, setAvailableFrom] = useState(
    cv?.available_from ? cv.available_from.slice(0, 10) : '',
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sync state whenever cv changes
  useEffect(() => {
    if (!cv) return
    setTitle(cv.title || '')
    setSummary(cv.summary || '')
    setMonthsExp(
      cv.total_months_of_experience != null
        ? String(cv.total_months_of_experience)
        : '',
    )
    setExpectedSalary(
      cv.expected_salary != null ? String(cv.expected_salary) : '',
    )
    setCurrency(cv.currency || 'VND')
    setAvailableFrom(cv.available_from ? cv.available_from.slice(0, 10) : '')
  }, [cv, isOpen])

  if (!isOpen || !cv) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.error('Vị trí ứng tuyển không được để trống.')
      return
    }

    const payload: PartialUpdateCvPayload = {
      title: title.trim(),
      summary: summary.trim() || null,
      total_months_of_experience:
        monthsExp !== '' ? Math.max(0, parseInt(monthsExp, 10)) : null,
      expected_salary:
        expectedSalary !== '' ? Math.max(0, parseFloat(expectedSalary)) : null,
      currency: currency.trim() || null,
      available_from: availableFrom ? `${availableFrom}T00:00:00Z` : null,
    }

    setIsSubmitting(true)
    try {
      const updated = await cvRepository.updateCv(cv.id, payload)
      toast.success('Đã cập nhật thông tin hồ sơ CV thành công!')
      onSuccess(updated)
      onClose()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể cập nhật thông tin CV.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-[#1E2638]">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">📄</span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Chỉnh sửa thông tin hồ sơ CV
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cập nhật vị trí, tóm tắt và các thông tin cơ bản của hồ sơ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-3.5 pr-1">
          <div>
            <label htmlFor="edit-cv-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Vị trí ứng tuyển / Tiêu đề hồ sơ <span className="text-rose-500">*</span>
            </label>
            <input
              id="edit-cv-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Senior Frontend Engineer"
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
            />
          </div>

          <div>
            <label htmlFor="edit-cv-summary" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tóm tắt hồ sơ (Professional Summary)
            </label>
            <textarea
              id="edit-cv-summary"
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Tóm tắt ngắn gọn kinh nghiệm, thế mạnh và định hướng nghề nghiệp..."
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] p-3 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-cv-exp" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tổng kinh nghiệm (tháng)
              </label>
              <input
                id="edit-cv-exp"
                type="number"
                min={0}
                value={monthsExp}
                onChange={(e) => setMonthsExp(e.target.value)}
                placeholder="VD: 36 (3 năm)"
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
              />
            </div>

            <div>
              <label htmlFor="edit-cv-available" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Có thể bắt đầu làm việc từ
              </label>
              <input
                id="edit-cv-available"
                type="date"
                value={availableFrom}
                onChange={(e) => setAvailableFrom(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="edit-cv-salary" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mức lương mong muốn
              </label>
              <input
                id="edit-cv-salary"
                type="number"
                min={0}
                value={expectedSalary}
                onChange={(e) => setExpectedSalary(e.target.value)}
                placeholder="VD: 25000000"
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
              />
            </div>

            <div>
              <label htmlFor="edit-cv-currency" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Đơn vị tiền tệ
              </label>
              <select
                id="edit-cv-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
              >
                <option value="VND">VND</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-[#1E2638]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 shadow-xs transition cursor-pointer"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

