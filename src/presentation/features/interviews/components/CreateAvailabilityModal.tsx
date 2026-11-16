import { useState, type FC } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { type CreateAvailabilitySchedulePayload } from '@/domain/models/Availability'
import { toast } from 'sonner'

export interface CreateAvailabilityModalProps {
  isOpen: boolean
  sessions?: RecruitmentSession[]
  onClose: () => void
  onSuccess: () => void
}

interface TempSlot {
  id: string
  slot_date: string
  start_time: string
  end_time: string
}

function formatLocalDate(d: Date | string | null | undefined): string {
  if (!d) return ''
  const dateObj = typeof d === 'string' ? new Date(d) : d
  if (Number.isNaN(dateObj.getTime())) return ''
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const CreateAvailabilityModal: FC<CreateAvailabilityModalProps> = ({
  isOpen,
  sessions = [],
  onClose,
  onSuccess,
}) => {
  const { availabilityRepository } = useRepository()

  // Form states
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selectedSessionId, setSelectedSessionId] = useState<string>('')
  const [timezone] = useState('Asia/Ho_Chi_Minh')

  // Slot builder states
  const [slotDate, setSlotDate] = useState(() => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    return formatLocalDate(tomorrow)
  })
  const [startTime, setStartTime] = useState('14:00')
  const [endTime, setEndTime] = useState('17:00')
  const [slots, setSlots] = useState<TempSlot[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isOpen) return null

  // Helpers
  const handleAddSlot = () => {
    if (!slotDate) {
      toast.error('Vui lòng chọn ngày rảnh!')
      return
    }
    if (startTime >= endTime) {
      toast.error('Giờ bắt đầu phải trước giờ kết thúc!')
      return
    }

    // Format times to HH:mm:00
    const formattedStart = startTime.length === 5 ? `${startTime}:00` : startTime
    const formattedEnd = endTime.length === 5 ? `${endTime}:00` : endTime

    // Check duplicate
    const isDup = slots.some(
      (s) =>
        s.slot_date === slotDate &&
        s.start_time === formattedStart &&
        s.end_time === formattedEnd,
    )
    if (isDup) {
      toast.error('Khung giờ này đã được thêm vào danh sách!')
      return
    }

    const newSlot: TempSlot = {
      id: `${Date.now()}-${Math.random()}`,
      slot_date: slotDate,
      start_time: formattedStart,
      end_time: formattedEnd,
    }

    setSlots((prev) => [...prev, newSlot].sort((a, b) => {
      if (a.slot_date !== b.slot_date) return a.slot_date.localeCompare(b.slot_date)
      return a.start_time.localeCompare(b.start_time)
    }))
    toast.success('Đã thêm khung giờ rảnh!')
  }

  const handleRemoveSlot = (id: string) => {
    setSlots((prev) => prev.filter((s) => s.id !== id))
  }

  // Quick preset handlers
  const applyPreset = (start: string, end: string) => {
    setStartTime(start)
    setEndTime(end)
  }

  // Quick apply to next 5 weekdays
  const handleApplyNextWeekdays = (start: string, end: string) => {
    const formattedStart = `${start}:00`
    const formattedEnd = `${end}:00`
    const newAdded: TempSlot[] = []

    const curr = new Date()
    let addedCount = 0
    let daysAhead = 1

    while (addedCount < 5 && daysAhead < 15) {
      const target = new Date()
      target.setDate(curr.getDate() + daysAhead)
      const dayOfWeek = target.getDay() // 0 = Sun, 6 = Sat
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        const dateStr = formatLocalDate(target)
        const already = slots.some(
          (s) =>
            s.slot_date === dateStr &&
            s.start_time === formattedStart &&
            s.end_time === formattedEnd,
        )
        if (!already) {
          newAdded.push({
            id: `${Date.now()}-${daysAhead}`,
            slot_date: dateStr,
            start_time: formattedStart,
            end_time: formattedEnd,
          })
        }
        addedCount++
      }
      daysAhead++
    }

    if (newAdded.length > 0) {
      setSlots((prev) =>
        [...prev, ...newAdded].sort((a, b) => {
          if (a.slot_date !== b.slot_date)
            return a.slot_date.localeCompare(b.slot_date)
          return a.start_time.localeCompare(b.start_time)
        }),
      )
      toast.success(`Đã tự động thêm ${newAdded.length} khung giờ cho các ngày làm việc tới!`)
    } else {
      toast.info('Các khung giờ này đã tồn tại trong danh sách.')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedName = name.trim() || `Lịch rảnh phỏng vấn - ${new Date().toLocaleDateString('vi-VN')}`

    if (slots.length === 0) {
      toast.error('Vui lòng thêm ít nhất 1 khung giờ rảnh vào danh sách!')
      return
    }

    setIsSubmitting(true)
    try {
      const payload: CreateAvailabilitySchedulePayload = {
        name: trimmedName,
        description: description.trim() || undefined,
        timezone,
        recruitment_session_id: selectedSessionId || undefined,
        slots: slots.map((s) => ({
          slot_date: s.slot_date,
          start_time: s.start_time,
          end_time: s.end_time,
        })),
      }

      await availabilityRepository.create(payload)
      toast.success('Đã lưu lịch rảnh thành công!')
      onSuccess()
      onClose()
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.error?.message ||
        err?.message ||
        'Không thể lưu lịch rảnh. Vui lòng thử lại.'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Format date helper for display
  const formatDateLabel = (isoDate: string) => {
    const d = new Date(isoDate)
    const dayNames = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']
    return `${dayNames[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border border-stone-200 bg-white shadow-2xl dark:border-[#222E42] dark:bg-[#131926] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4.5 dark:border-slate-800 bg-stone-50/50 dark:bg-slate-900/50">
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-white">
              Thêm khung giờ rảnh phỏng vấn
            </h2>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Khai báo các khung giờ bạn có thể tham gia phỏng vấn để HR xếp lịch phù hợp
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* General Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              1. Thông tin chung
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1.5">
                  Tên lịch rảnh <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Giờ rảnh phỏng vấn tuần 47"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-900 placeholder-stone-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1.5">
                  Phiên tuyển dụng áp dụng
                </label>
                <select
                  value={selectedSessionId}
                  onChange={(e) => setSelectedSessionId(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-stone-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
                >
                  <option value="">-- Tất cả phiên / Lịch rảnh chung --</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      #{s.intake_code || s.jd_role} - {s.jd_role || 'Vị trí'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1.5">
                Ghi chú thêm (tùy chọn)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="VD: Chỉ phỏng vấn online qua Google Meet, cần báo trước 1 ngày..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs font-medium text-stone-900 placeholder-stone-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white resize-none"
              />
            </div>
          </div>

          <hr className="border-stone-100 dark:border-slate-800" />

          {/* Slots Builder */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                2. Thiết lập các khung giờ rảnh
              </h3>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-stone-500 dark:text-slate-400">Mẫu nhanh cả tuần:</span>
                <button
                  type="button"
                  onClick={() => handleApplyNextWeekdays('14:00', '17:00')}
                  className="px-2 py-0.5 rounded-lg border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer transition"
                >
                  ☀️ Chiều (T2-T6)
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyNextWeekdays('09:00', '11:30')}
                  className="px-2 py-0.5 rounded-lg border border-amber-200 bg-amber-50 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 cursor-pointer transition"
                >
                  🌅 Sáng (T2-T6)
                </button>
              </div>
            </div>

            {/* Input Row */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-300 mb-1">
                    Ngày rảnh
                  </label>
                  <input
                    type="date"
                    value={slotDate}
                    onChange={(e) => setSlotDate(e.target.value)}
                    min={formatLocalDate(new Date())}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-300 mb-1">
                    Giờ bắt đầu
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-300 mb-1">
                    Giờ kết thúc
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {/* Presets buttons and Add button */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-stone-500 dark:text-slate-400">Giờ mẫu:</span>
                  <button
                    type="button"
                    onClick={() => applyPreset('09:00', '11:30')}
                    className="px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-stone-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    09:00 - 11:30
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('14:00', '17:00')}
                    className="px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-stone-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    14:00 - 17:00
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('18:30', '20:30')}
                    className="px-2 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-stone-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    18:30 - 20:30
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddSlot}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition cursor-pointer flex items-center justify-center"
                >
                  Thêm khung giờ này
                </button>
              </div>
            </div>

            {/* Added Slots List */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-700 dark:text-slate-300">
                  Danh sách khung giờ rảnh ({slots.length})
                </span>
                {slots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSlots([])}
                    className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                  >
                    Xóa tất cả
                  </button>
                )}
              </div>

              {slots.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-200 p-6 text-center dark:border-slate-800 bg-stone-50/40 dark:bg-slate-900/20">
                  <p className="text-xs text-stone-500 dark:text-slate-400">
                    Chưa có khung giờ rảnh nào được thêm. Hãy chọn ngày & giờ ở trên rồi nhấn nút "Thêm khung giờ này".
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                  {slots.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm">🗓</span>
                        <div>
                          <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                            {formatDateLabel(s.slot_date)}
                          </p>
                          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(s.id)}
                        className="text-stone-400 hover:text-rose-500 p-1 text-xs cursor-pointer transition"
                        title="Xóa khung giờ"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-stone-200 text-xs font-bold text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSubmitting || slots.length === 0}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold shadow-md transition cursor-pointer flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <span>✓</span>
                  <span>Lưu {slots.length} khung giờ rảnh</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

