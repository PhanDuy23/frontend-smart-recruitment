import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FC,
} from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import { type AvailabilitySchedule } from '@/domain/models/Availability'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { type CVDetail } from '@/domain/models/CV'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import { toast } from 'sonner'

// ── Types & Constants ────────────────────────────────────────────────────────

export interface InterviewerAvailabilityViewProps {
  sessions?: RecruitmentSession[]
  onScheduleChanged?: () => void
}

const HOURS = [
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
]

const DAY_LABELS = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
]

function formatDateToIso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function formatDisplayDate(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

function getWeekDays(refDate: Date): Date[] {
  const d = new Date(refDate)
  const day = d.getDay()
  // Monday is 1, Sunday is 0
  const diffToMonday = day === 0 ? -6 : 1 - day
  const monday = new Date(d)
  monday.setDate(d.getDate() + diffToMonday)
  monday.setHours(0, 0, 0, 0)

  const days: Date[] = []
  for (let i = 0; i < 7; i++) {
    const nextDay = new Date(monday)
    nextDay.setDate(monday.getDate() + i)
    days.push(nextDay)
  }
  return days
}

function parseStartHour(timeStr: string): number {
  if (!timeStr) return 0
  const parts = timeStr.split(':')
  return parseInt(parts[0], 10) || 0
}

function parseEndHour(timeStr: string): number {
  if (!timeStr) return 0
  const parts = timeStr.split(':')
  const h = parseInt(parts[0], 10) || 0
  const m = parseInt(parts[1], 10) || 0
  return m > 0 ? h + 1 : h
}

/**
 * Merge contiguous hour keys (YYYY-MM-DD_HH:00) per date into backend slot items.
 */
function convertKeysToSlots(
  keys: Set<string>,
): Array<{ slot_date: string; start_time: string; end_time: string }> {
  const byDate = new Map<string, number[]>()
  for (const key of keys) {
    const [dateStr, hourStr] = key.split('_')
    if (!dateStr || !hourStr) continue
    const h = parseInt(hourStr.split(':')[0], 10)
    if (Number.isNaN(h)) continue
    const list = byDate.get(dateStr) || []
    list.push(h)
    byDate.set(dateStr, list)
  }

  const result: Array<{
    slot_date: string
    start_time: string
    end_time: string
  }> = []
  const pad = (n: number) => String(n).padStart(2, '0')

  const sortedDates = Array.from(byDate.keys()).sort()
  for (const dateStr of sortedDates) {
    const hours = byDate.get(dateStr)!.sort((a, b) => a - b)
    const uniqueHours = Array.from(new Set(hours))

    let rangeStart: number | null = null
    let prevHour: number | null = null

    for (const h of uniqueHours) {
      if (rangeStart === null) {
        rangeStart = h
        prevHour = h
      } else if (prevHour !== null && h === prevHour + 1) {
        prevHour = h
      } else {
        result.push({
          slot_date: dateStr,
          start_time: `${pad(rangeStart)}:00:00`,
          end_time: `${pad(prevHour! + 1)}:00:00`,
        })
        rangeStart = h
        prevHour = h
      }
    }

    if (rangeStart !== null && prevHour !== null) {
      result.push({
        slot_date: dateStr,
        start_time: `${pad(rangeStart)}:00:00`,
        end_time: `${pad(prevHour + 1)}:00:00`,
      })
    }
  }

  return result
}

// ── Component ────────────────────────────────────────────────────────────────

export const InterviewerAvailabilityView: FC<
  InterviewerAvailabilityViewProps
> = ({ onScheduleChanged }) => {
  const { availabilityRepository } = useRepository()

  // Week navigation
  const [weekRef, setWeekRef] = useState<Date>(new Date())
  const weekDays = useMemo(() => getWeekDays(weekRef), [weekRef])
  const todayIso = useMemo(() => formatDateToIso(new Date()), [])

  // Schedules state
  const [, setSchedules] = useState<AvailabilitySchedule[]>([])
  const [activeScheduleId, setActiveScheduleId] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [isSaving, setIsSaving] = useState<boolean>(false)

  // Candidate interviews state (to show booked appointments on the grid)
  const [bookedInterviewsMap, setBookedInterviewsMap] = useState<
    Map<string, string>
  >(new Map())

  // Availability Keys state: Set of "YYYY-MM-DD_HH:00"
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [initialKeys, setInitialKeys] = useState<Set<string>>(new Set())

  // Drag selection state
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const dragModeRef = useRef<'add' | 'remove'>('add')

  // Fetch own schedules & candidate interviews
  const fetchData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      try {
        // 1. Fetch own personal availability schedules (per person, not per session)
        const list = await availabilityRepository.listMine(1, 100, signal)
        if (signal?.aborted) return

        setSchedules(list)

        const keys = new Set<string>()
        const pad = (n: number) => String(n).padStart(2, '0')

        if (list.length > 0) {
          setActiveScheduleId(list[0].id)
          // Populate keys from existing schedules/slots
          for (const sch of list) {
            for (const slot of sch.slots || []) {
              const startH = parseStartHour(slot.start_time)
              const endH = parseEndHour(slot.end_time)
              for (let h = startH; h < endH; h++) {
                keys.add(`${slot.slot_date}_${pad(h)}:00`)
              }
            }
          }
        } else {
          setActiveScheduleId(null)
        }

        setSelectedKeys(new Set(keys))
        setInitialKeys(new Set(keys))

        // 2. Fetch interviews booked for this interviewer to overlay on the calendar
        try {
          const client = HttpClient.getAxiosInstance()
          const cvsRes = await client.post<{
            success: boolean
            data: CVDetail[]
          }>(
            Endpoints.CV.FILTER,
            { page: 1, page_size: 100, expand: 'full' },
            { signal },
          )
          if (!signal?.aborted && cvsRes.data?.data) {
            const bMap = new Map<string, string>()
            for (const cv of cvsRes.data.data) {
              if (cv.interview_schedule) {
                const d = new Date(cv.interview_schedule)
                if (!Number.isNaN(d.getTime())) {
                  const dIso = formatDateToIso(d)
                  const hStr = `${pad(d.getHours())}:00`
                  const candName =
                    cv.candidate?.full_name || cv.title || 'Ứng viên'
                  bMap.set(`${dIso}_${hStr}`, candName)
                }
              }
            }
            setBookedInterviewsMap(bMap)
          }
        } catch {
          // non-fatal if candidate fetch fails
        }
      } catch (err: any) {
        if (!signal?.aborted) {
          toast.error(
            err?.error?.message || 'Không thể tải danh sách khung giờ rảnh.',
          )
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false)
        }
      }
    },
    [availabilityRepository],
  )

  useEffect(() => {
    const controller = new AbortController()
    fetchData(controller.signal)
    return () => controller.abort()
  }, [fetchData])

  // Stop drag on window mouse up
  useEffect(() => {
    const handleMouseUp = () => {
      setIsDragging(false)
    }
    window.addEventListener('mouseup', handleMouseUp)
    return () => window.removeEventListener('mouseup', handleMouseUp)
  }, [])

  // Check unsaved changes
  const hasUnsavedChanges = useMemo(() => {
    if (selectedKeys.size !== initialKeys.size) return true
    for (const k of selectedKeys) {
      if (!initialKeys.has(k)) return true
    }
    return false
  }, [selectedKeys, initialKeys])

  // Week label
  const weekRangeLabel = useMemo(() => {
    return `Tuần: ${formatDisplayDate(weekDays[0])} – ${formatDisplayDate(weekDays[6])}`
  }, [weekDays])

  // ── Cell Toggle & Drag Handlers ──────────────────────────────────────────

  const handleCellMouseDown = (slotKey: string) => {
    const isBooked = bookedInterviewsMap.has(slotKey)
    if (isBooked) {
      toast.info(
        `Giờ này bạn đã có lịch phỏng vấn ứng viên (${bookedInterviewsMap.get(slotKey)}).`,
      )
      return
    }

    const nextMode = selectedKeys.has(slotKey) ? 'remove' : 'add'
    dragModeRef.current = nextMode
    setIsDragging(true)

    setSelectedKeys((prev) => {
      const next = new Set(prev)
      if (nextMode === 'add') {
        next.add(slotKey)
      } else {
        next.delete(slotKey)
      }
      return next
    })
  }

  const handleCellMouseEnter = (slotKey: string) => {
    if (!isDragging) return
    if (bookedInterviewsMap.has(slotKey)) return

    setSelectedKeys((prev) => {
      const next = new Set(prev)
      if (dragModeRef.current === 'add') {
        next.add(slotKey)
      } else {
        next.delete(slotKey)
      }
      return next
    })
  }

  // ── Quick Presets ────────────────────────────────────────────────────────

  const handlePresetMorning = () => {
    // Add 08:00 - 12:00 (08:00, 09:00, 10:00, 11:00) for Mon-Fri of current week
    const morningHours = ['08:00', '09:00', '10:00', '11:00']
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      for (let i = 0; i < 5; i++) {
        const dIso = formatDateToIso(weekDays[i])
        for (const h of morningHours) {
          const key = `${dIso}_${h}`
          if (!bookedInterviewsMap.has(key)) {
            next.add(key)
          }
        }
      }
      return next
    })
    toast.success('Đã chọn khung giờ sáng (08:00 - 12:00) từ Thứ Hai đến Thứ Sáu!')
  }

  const handlePresetAfternoon = () => {
    // Add 14:00 - 17:00 (14:00, 15:00, 16:00) for Mon-Fri of current week
    const afternoonHours = ['14:00', '15:00', '16:00']
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      for (let i = 0; i < 5; i++) {
        const dIso = formatDateToIso(weekDays[i])
        for (const h of afternoonHours) {
          const key = `${dIso}_${h}`
          if (!bookedInterviewsMap.has(key)) {
            next.add(key)
          }
        }
      }
      return next
    })
    toast.success('Đã chọn khung giờ chiều (14:00 - 17:00) từ Thứ Hai đến Thứ Sáu!')
  }

  const handleClearCurrentWeek = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      for (const day of weekDays) {
        const dIso = formatDateToIso(day)
        for (const h of HOURS) {
          next.delete(`${dIso}_${h}`)
        }
      }
      return next
    })
    toast.info('Đã xóa tất cả khung giờ rảnh trong tuần này.')
  }

  const handleRevertChanges = () => {
    setSelectedKeys(new Set(initialKeys))
    toast.info('Đã hoàn tác các thay đổi chưa lưu.')
  }

  // ── Save Availability (Per Person, No Session Filter) ────────────────────

  const handleSaveAvailability = async () => {
    setIsSaving(true)
    try {
      const mergedSlots = convertKeysToSlots(selectedKeys)

      if (activeScheduleId) {
        // Update existing schedule (personal availability)
        await availabilityRepository.update(activeScheduleId, {
          slots: mergedSlots,
          recruitment_session_id: null,
        })
      } else {
        // Create new schedule (personal availability)
        const created = await availabilityRepository.create({
          name: 'Lịch rảnh phỏng vấn',
          description:
            'Lịch rảnh do phỏng vấn viên thiết lập trực tiếp trên bảng lịch tuần',
          timezone: 'Asia/Ho_Chi_Minh',
          recruitment_session_id: null,
          slots: mergedSlots,
        })
        setActiveScheduleId(created.id)
      }

      setInitialKeys(new Set(selectedKeys))
      toast.success('Đã lưu thành công')
      onScheduleChanged?.()
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.error?.message ||
        'Không thể lưu lịch rảnh. Vui lòng thử lại.'
      toast.error(msg)
    } finally {
      setIsSaving(false)
    }
  }

  // ── Week Navigators ──────────────────────────────────────────────────────

  const handlePrevWeek = () => {
    setWeekRef((prev) => {
      const d = new Date(prev)
      d.setDate(d.getDate() - 7)
      return d
    })
  }

  const handleToday = () => {
    setWeekRef(new Date())
  }

  const handleNextWeek = () => {
    setWeekRef((prev) => {
      const d = new Date(prev)
      d.setDate(d.getDate() + 7)
      return d
    })
  }

  return (
    <div className="space-y-4">
      {/* ── The Interactive 7-Day Calendar Grid (matching HR booking UI) ── */}
      <div className="overflow-hidden rounded-2xl border border-stone-300 bg-white shadow-sm dark:border-slate-700 dark:bg-[#0f172a]">
        {/* Navigation & Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 border-b border-stone-200 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-900/40">
          {/* Week Range Label & Unsaved Status Indicator */}
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-sm font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              📅
            </span>
            <span className="text-sm font-bold text-stone-900 dark:text-white">
              {weekRangeLabel}
            </span>
            {hasUnsavedChanges ? (
              <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                ⚠️ Có thay đổi chưa lưu
              </span>
            ) : (
              <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                ✓ Đã đồng bộ ({selectedKeys.size} giờ)
              </span>
            )}
          </div>

          {/* Quick Presets, Navigation & Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Presets */}
            <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-1 shadow-2xs dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={handlePresetMorning}
                className="rounded-lg px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/50 transition cursor-pointer"
                title="Chọn 08:00 - 12:00 từ Thứ 2 đến Thứ 6"
              >
                + Sáng (8h-12h)
              </button>
              <div className="h-3 w-px bg-stone-200 dark:bg-slate-700" />
              <button
                type="button"
                onClick={handlePresetAfternoon}
                className="rounded-lg px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/50 transition cursor-pointer"
                title="Chọn 14:00 - 17:00 từ Thứ 2 đến Thứ 6"
              >
                + Chiều (14h-17h)
              </button>
              <div className="h-3 w-px bg-stone-200 dark:bg-slate-700" />
              <button
                type="button"
                onClick={handleClearCurrentWeek}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 transition cursor-pointer"
                title="Xóa tất cả khung giờ rảnh trong tuần này"
              >
                Xóa tuần này
              </button>
            </div>

            {/* Week navigation */}
            <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-1 shadow-2xs dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={handlePrevWeek}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-700 transition cursor-pointer"
                title="Tuần trước"
              >
                ← Tuần trước
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 shadow-xs transition cursor-pointer"
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={handleNextWeek}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-700 transition cursor-pointer"
                title="Tuần sau"
              >
                Tuần sau →
              </button>
            </div>

            {/* Revert Button */}
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={handleRevertChanges}
                disabled={isSaving}
                className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-600 shadow-2xs hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                ↶ Hoàn tác
              </button>
            )}

            {/* Save Button */}
            <button
              type="button"
              onClick={handleSaveAvailability}
              disabled={!hasUnsavedChanges || isSaving || loading}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1 text-xs font-bold text-white shadow-md transition cursor-pointer ${
                hasUnsavedChanges && !loading
                  ? 'bg-emerald-600 hover:bg-emerald-500 ring-2 ring-emerald-500/30'
                  : 'bg-stone-300 dark:bg-slate-700 text-stone-500 dark:text-slate-400 cursor-not-allowed shadow-none'
              }`}
            >
              {isSaving ? (
                <>
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <span>💾</span>
                  <span>Lưu lịch rảnh</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Legend strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-stone-200 dark:border-slate-800 bg-stone-100/50 dark:bg-slate-800/40 text-[11px]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
              <span className="inline-block h-3.5 w-3.5 rounded bg-emerald-600 text-white text-[9px] font-bold text-center leading-3.5">
                ✓
              </span>
              <span>Rảnh phỏng vấn (Đã chọn)</span>
            </span>

            <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
              <span className="inline-block h-3.5 w-3.5 rounded border border-indigo-400 bg-indigo-100 text-indigo-800 text-[9px] font-bold text-center leading-3.5">
                ★
              </span>
              <span>Đã có lịch hẹn ứng viên</span>
            </span>

            <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
              <span className="inline-block h-3.5 w-3.5 rounded border border-stone-300 bg-white text-stone-400 text-[9px] font-bold text-center leading-3.5">
                +
              </span>
              <span>Chưa đăng ký (Bấm để thêm)</span>
            </span>
          </div>

          <span className="text-stone-400 dark:text-slate-500 italic text-[11px]">
            * Giữ chuột và kéo để chọn nhanh nhiều giờ
          </span>
        </div>

        {/* The 7-Day × 16-Hour Table */}
        <div className="min-w-[760px] overflow-x-auto">
          <table className="w-full border-collapse text-xs table-fixed">
            <thead>
              <tr className="border-b border-stone-300 bg-stone-100/90 dark:border-slate-700 dark:bg-slate-800">
                {/* 7 Days Columns */}
                {weekDays.map((dayDate, i) => {
                  const dayIso = formatDateToIso(dayDate)
                  const isToday = dayIso === todayIso
                  const dateShort = `${String(dayDate.getDate()).padStart(2, '0')}/${String(dayDate.getMonth() + 1).padStart(2, '0')}`

                  return (
                    <th
                      key={dayIso}
                      className="py-3 px-2 text-center border-r border-stone-200 dark:border-slate-700 transition"
                    >
                      <p className="text-[11px] font-bold text-stone-500 dark:text-slate-400 uppercase tracking-wider">
                        {DAY_LABELS[i]}
                      </p>
                      <div className="mt-0.5 flex items-center justify-center gap-1">
                        <span
                          className={`text-sm font-bold ${
                            isToday
                              ? 'rounded-full bg-emerald-600 px-2 py-0.5 text-white'
                              : 'text-stone-900 dark:text-white'
                          }`}
                        >
                          {dateShort}
                        </span>
                      </div>
                    </th>
                  )
                })}

                {/* Right-hand red column header (GIỜ) */}
                <th className="w-16 py-3 px-1 text-center bg-[#8b1522] text-white font-bold tracking-wider text-[11px]">
                  GIỜ
                </th>
              </tr>
            </thead>

            <tbody>
              {HOURS.map((hour) => {
                return (
                  <tr
                    key={hour}
                    className="border-b border-stone-200 dark:border-slate-800/80 hover:bg-stone-50/40 dark:hover:bg-slate-800/20"
                  >
                    {/* 7 Days cells for this hour */}
                    {weekDays.map((dayDate) => {
                      const dayIso = formatDateToIso(dayDate)
                      const slotKey = `${dayIso}_${hour}`
                      const isSelected = selectedKeys.has(slotKey)
                      const bookedCandidate = bookedInterviewsMap.get(slotKey)

                      return (
                        <td
                          key={slotKey}
                          onMouseDown={() => handleCellMouseDown(slotKey)}
                          onMouseEnter={() => handleCellMouseEnter(slotKey)}
                          className={`relative h-12 border-r border-stone-200 p-1 transition cursor-pointer select-none dark:border-slate-800 ${
                            isSelected
                              ? 'bg-emerald-500/25 ring-2 ring-inset ring-emerald-600 font-bold dark:bg-emerald-900/50'
                              : bookedCandidate
                                ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                                : 'hover:bg-emerald-50/40 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          {/* Cell Content / Badges */}
                          {isSelected ? (
                            <div className="flex h-full w-full flex-col items-center justify-center rounded-md bg-emerald-600 text-[10px] font-bold text-white shadow-xs">
                              <span>✓ Rảnh</span>
                              <span className="text-[9px] opacity-90">
                                {hour}
                              </span>
                            </div>
                          ) : bookedCandidate ? (
                            <div
                              className="flex h-full w-full flex-col justify-center rounded-md border border-indigo-200 bg-indigo-100/70 px-1 text-[10px] font-medium text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                              title={`Đã có lịch phỏng vấn: ${bookedCandidate}`}
                            >
                              <span className="truncate font-semibold">
                                ★ Lịch PV
                              </span>
                              <span className="truncate text-[9px] opacity-80">
                                {bookedCandidate}
                              </span>
                            </div>
                          ) : (
                            <div className="h-full w-full opacity-0 hover:opacity-100 flex items-center justify-center text-[10px] text-emerald-600 font-semibold">
                              + Rảnh
                            </div>
                          )}
                        </td>
                      )
                    })}

                    {/* Right-hand Red Hour Column */}
                    <td className="w-16 bg-[#8b1522] text-white text-center font-bold text-xs py-2 tracking-wide select-none">
                      {hour}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Footer save prompt if there are unsaved changes */}
        {hasUnsavedChanges && (
          <div className="flex items-center justify-between gap-4 p-4 border-t border-amber-200 bg-amber-50/80 dark:border-amber-900/40 dark:bg-amber-950/30">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
              <span className="text-base">⚠️</span>
              <span>
                Bạn có các thay đổi chưa lưu trên bảng lịch. Nhấn "Lưu lịch rảnh" để cập nhật vào hệ thống.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRevertChanges}
                className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 shadow-2xs hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-800 dark:text-amber-300 transition cursor-pointer"
              >
                Hoàn tác
              </button>
              <button
                type="button"
                onClick={handleSaveAvailability}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-500 transition cursor-pointer"
              >
                {isSaving ? 'Đang lưu...' : '💾 Lưu lịch rảnh'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
