import { useCallback, useEffect, useMemo, useState, type FC } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import { type AvailabilitySchedule, type AvailabilitySlot } from '@/domain/models/Availability'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { CreateAvailabilityModal } from './CreateAvailabilityModal'
import { toast } from 'sonner'

export interface InterviewerAvailabilityViewProps {
  sessions?: RecruitmentSession[]
  onScheduleChanged?: () => void
}

function formatDate(isoDate: string): string {
  const d = new Date(isoDate)
  if (Number.isNaN(d.getTime())) return isoDate
  const dayNames = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
  const dayName = dayNames[d.getDay()]
  const dateStr = d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  return `${dayName}, ${dateStr}`
}

function formatTime(timeStr: string): string {
  if (!timeStr) return ''
  return timeStr.slice(0, 5)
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

export const InterviewerAvailabilityView: FC<InterviewerAvailabilityViewProps> = ({
  sessions = [],
  onScheduleChanged,
}) => {
  const { availabilityRepository, recruitmentSessionRepository } = useRepository()

  const [internalSessions, setInternalSessions] = useState<RecruitmentSession[]>(sessions)

  useEffect(() => {
    if (sessions && sessions.length > 0) {
      setInternalSessions(sessions)
    } else {
      recruitmentSessionRepository
        .list({ page: 1, page_size: 100 })
        .then((res) => setInternalSessions(res.items || []))
        .catch(() => {})
    }
  }, [sessions, recruitmentSessionRepository])

  const [schedules, setSchedules] = useState<AvailabilitySchedule[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [expandedScheduleId, setExpandedScheduleId] = useState<string | null>(null)

  // Fast map session id -> session
  const sessionMap = useMemo(() => {
    const map = new Map<string, RecruitmentSession>()
    for (const s of internalSessions) {
      map.set(s.id, s)
    }
    return map
  }, [internalSessions])

  // Fetch own schedules
  const fetchSchedules = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      try {
        const list = await availabilityRepository.listMine(1, 50, signal)
        if (!signal?.aborted) {
          setSchedules(list)
          if (list.length > 0 && !expandedScheduleId) {
            setExpandedScheduleId(list[0].id)
          }
        }
      } catch (err: any) {
        if (!signal?.aborted) {
          toast.error(err?.error?.message || 'Không thể tải danh sách lịch rảnh.')
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false)
        }
      }
    },
    [availabilityRepository, expandedScheduleId],
  )

  useEffect(() => {
    const controller = new AbortController()
    fetchSchedules(controller.signal)
    return () => controller.abort()
  }, [fetchSchedules])

  // Delete schedule
  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa lịch rảnh "${name}"?`)) {
      return
    }

    setDeletingId(id)
    try {
      await availabilityRepository.delete(id)
      setSchedules((prev) => prev.filter((s) => s.id !== id))
      toast.success('Đã xóa lịch rảnh thành công!')
      onScheduleChanged?.()
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể xóa lịch rảnh.')
    } finally {
      setDeletingId(null)
    }
  }

  // Aggregate metrics
  const metrics = useMemo(() => {
    let totalSlots = 0
    let upcomingSlots = 0
    const today = formatLocalDate(new Date())

    for (const s of schedules) {
      const slots = s.slots || []
      totalSlots += slots.length
      for (const slot of slots) {
        if (slot.slot_date >= today) {
          upcomingSlots++
        }
      }
    }

    return {
      totalSchedules: schedules.length,
      totalSlots,
      upcomingSlots,
    }
  }, [schedules])

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-stone-900 dark:text-white">
              Cài đặt khung giờ rảnh phỏng vấn
            </h2>
            <p className="mt-1 text-xs text-stone-500 dark:text-slate-400 max-w-xl">
              Khai báo các khung giờ bạn có thể nhận phỏng vấn ứng viên. Bộ phận HR sẽ tự động nhìn thấy các giờ rảnh này trên lịch để xếp lịch phù hợp, tránh trùng lịch.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => fetchSchedules()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              <svg
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>Làm mới</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-500 transition cursor-pointer"
            >
              <span>+</span>
              <span>Thêm khung giờ rảnh</span>
            </button>
          </div>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-stone-100 dark:border-slate-800/80">
          <div className="rounded-xl bg-stone-50 p-3 dark:bg-slate-800/50">
            <p className="text-[11px] font-semibold text-stone-500 dark:text-slate-400 uppercase tracking-wider">
              Tổng số gói lịch rảnh
            </p>
            <p className="mt-1 text-xl font-bold text-stone-900 dark:text-white">
              {metrics.totalSchedules}
            </p>
          </div>

          <div className="rounded-xl bg-emerald-50/60 p-3 dark:bg-emerald-950/20">
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              Khung giờ sắp tới
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-300">
              {metrics.upcomingSlots} <span className="text-xs font-normal text-emerald-600">khung giờ</span>
            </p>
          </div>

          <div className="rounded-xl bg-sky-50/60 p-3 dark:bg-sky-950/20">
            <p className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 uppercase tracking-wider">
              Tổng số khung giờ đã tạo
            </p>
            <p className="mt-1 text-xl font-bold text-sky-700 dark:text-sky-300">
              {metrics.totalSlots}
            </p>
          </div>
        </div>
      </div>

      {/* Schedules List */}
      {loading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-3 border-emerald-600 border-t-transparent" />
          <p className="mt-3 text-xs font-medium text-stone-500 dark:text-slate-400">
            Đang tải danh sách khung giờ rảnh...
          </p>
        </div>
      ) : schedules.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-200 bg-white p-12 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="mt-4 text-base font-bold text-stone-800 dark:text-white">
            Bạn chưa đăng ký khung giờ rảnh nào
          </h3>
          <p className="mt-1.5 max-w-md mx-auto text-xs text-stone-500 dark:text-slate-400">
            Hãy khai báo các buổi bạn rảnh trong tuần để phòng nhân sự (HR) có thể sắp xếp lịch phỏng vấn ứng viên phù hợp với thời gian của bạn.
          </p>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-500 transition cursor-pointer"
          >
            <span>+</span>
            <span>Đăng ký khung giờ rảnh ngay</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {schedules.map((sch) => {
            const isExpanded = expandedScheduleId === sch.id
            const session = sch.recruitment_session_id
              ? sessionMap.get(sch.recruitment_session_id)
              : null
            const slots = sch.slots || []

            // Group slots by date
            const groupedSlots = slots.reduce<Record<string, AvailabilitySlot[]>>(
              (acc, slot) => {
                const dateKey = slot.slot_date
                if (!acc[dateKey]) acc[dateKey] = []
                acc[dateKey].push(slot)
                return acc
              },
              {},
            )
            const sortedDates = Object.keys(groupedSlots).sort()

            return (
              <div
                key={sch.id}
                className="rounded-2xl border border-stone-200 bg-white shadow-xs overflow-hidden dark:border-[#222E42] dark:bg-[#131926] transition"
              >
                {/* Schedule Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-5 bg-stone-50/50 dark:bg-slate-900/40 border-b border-stone-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedScheduleId(isExpanded ? null : sch.id)
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-stone-200 text-stone-600 hover:text-emerald-600 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-emerald-400 transition cursor-pointer text-sm font-bold"
                    >
                      {isExpanded ? '▲' : '▼'}
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                          {sch.name}
                        </h3>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          {sch.status === 'active' ? 'Đang áp dụng' : 'Lưu trữ'}
                        </span>
                        {session && (
                          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-semibold text-stone-700 dark:bg-slate-800 dark:text-slate-300">
                            Phiên: #{session.intake_code || session.jd_role}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
                        {sch.description || 'Không có ghi chú thêm'} • Múi giờ: {sch.timezone}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">
                      {slots.length} khung giờ rảnh
                    </span>
                    <button
                      type="button"
                      disabled={deletingId === sch.id}
                      onClick={() => handleDelete(sch.id, sch.name)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/40 transition cursor-pointer disabled:opacity-50"
                    >
                      {deletingId === sch.id ? 'Đang xóa...' : 'Xóa'}
                    </button>
                  </div>
                </div>

                {/* Slots details (Collapsible) */}
                {isExpanded && (
                  <div className="p-5">
                    {sortedDates.length === 0 ? (
                      <p className="text-xs text-stone-500 dark:text-slate-400 italic">
                        Lịch này chưa có khung giờ chi tiết nào.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {sortedDates.map((dateKey) => (
                          <div
                            key={dateKey}
                            className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/30"
                          >
                            <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-stone-200/60 dark:border-slate-700/60">
                              <span className="text-xs font-bold text-stone-800 dark:text-slate-200">
                                {formatDate(dateKey)}
                              </span>
                              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">
                                {groupedSlots[dateKey].length} ca
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              {groupedSlots[dateKey]
                                .sort((a, b) => a.start_time.localeCompare(b.start_time))
                                .map((slot, idx) => (
                                  <div
                                    key={slot.id || idx}
                                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 dark:border-slate-700 dark:bg-slate-800 text-xs shadow-2xs"
                                  >
                                    <span className="font-bold text-emerald-800 dark:text-emerald-300">
                                      {formatTime(slot.start_time)} - {formatTime(slot.end_time)}
                                    </span>
                                    <span className="text-[10px] text-stone-400 font-medium">
                                      Rảnh phỏng vấn
                                    </span>
                                  </div>
                                ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Add Availability */}
      <CreateAvailabilityModal
        isOpen={isCreateModalOpen}
        sessions={internalSessions}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {
          fetchSchedules()
          onScheduleChanged?.()
        }}
      />
    </div>
  )
}

