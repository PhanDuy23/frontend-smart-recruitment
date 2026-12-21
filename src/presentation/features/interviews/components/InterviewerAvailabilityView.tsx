// Lưới đăng ký lịch rảnh hàng tuần và xem các lịch phỏng vấn đã đặt của Interviewer.
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FC,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { cvApi } from '@/infrastructure/services/cvApi'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
} from '@/presentation/features/cv/cvQueryCache'
import { queryKeys } from '@/shared/queryKeys'
import { toast } from 'sonner'
import { extractApiErrorMessage, isRequestCanceled } from '@/shared/errors'
import {
  DAY_LABELS,
  INTERVIEW_HOURS as HOURS,
  formatDateToIso,
  formatDisplayDate,
  getWeekDays,
  parseEndHour,
  parseStartHour,
} from '../utils/calendarUtils'

// ── Types & Constants ────────────────────────────────────────────────────────

export interface InterviewerAvailabilityViewProps {
  sessions?: RecruitmentSession[]
  onScheduleChanged?: () => void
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
> = ({ sessions: sessionsProp, onScheduleChanged }) => {
  const { availabilityRepository, recruitmentSessionRepository } =
    useRepository()
  const queryClient = useQueryClient()

  // Week navigation
  const [weekRef, setWeekRef] = useState<Date>(new Date())
  const weekDays = useMemo(() => getWeekDays(weekRef), [weekRef])
  const todayIso = useMemo(() => formatDateToIso(new Date()), [])

  // Schedules state
  const [activeScheduleId, setActiveScheduleId] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState<boolean>(false)

  // Availability Keys state: Set of "YYYY-MM-DD_HH:00"
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [initialKeys, setInitialKeys] = useState<Set<string>>(new Set())

  // Drag selection state
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const dragModeRef = useRef<'add' | 'remove'>('add')

  const availabilityQuery = useQuery({
    queryKey: queryKeys.availability.mine(),
    queryFn: ({ signal }) => availabilityRepository.listMine(1, 100, signal),
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    retry: false,
  })

  const bookedCvsQuery = useQuery({
    queryKey: queryKeys.cvs.availabilityOverlay(),
    queryFn: async ({ signal }) => {
      return cvApi.filterAllPages(
        {
          page: 1,
          page_size: 100,
          expand: 'basic',
          cv: {
            statuses: [
              'CV_PASSED',
              'INTERVIEW_PASSED',
              'INTERVIEW_FAILED',
              'HIRED',
            ],
          },
        },
        signal,
      )
    },
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    retry: false,
  })

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.interviewList(),
    enabled: !sessionsProp,
    queryFn: async ({ signal }) => {
      const res = await recruitmentSessionRepository.list(
        { page: 1, page_size: 100 },
        signal,
      )
      return res.items || []
    },
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    retry: false,
  })

  const sessionMap = useMemo(() => {
    const map = new Map<string, RecruitmentSession>()
    for (const s of sessionsProp ?? sessionsQuery.data ?? []) {
      map.set(s.id, s)
    }
    return map
  }, [sessionsProp, sessionsQuery.data])

  const loading = availabilityQuery.isLoading

  const bookedInterviewsMap = useMemo(() => {
    const bMap = new Map<
      string,
      { candidateName: string; sessionName: string }
    >()
    const pad = (n: number) => String(n).padStart(2, '0')
    for (const cv of bookedCvsQuery.data ?? []) {
      if (cv.interview_schedule) {
        const d = new Date(cv.interview_schedule)
        if (!Number.isNaN(d.getTime())) {
          const dIso = formatDateToIso(d)
          const hStr = `${pad(d.getHours())}:00`
          const candidateName = cv.candidate?.full_name || cv.title || 'Ứng viên'
          const session = cv.recruitment_session_id
            ? sessionMap.get(cv.recruitment_session_id)
            : undefined
          const sessionName =
            session?.jd_role?.trim() || session?.intake_code?.trim() || ''
          bMap.set(`${dIso}_${hStr}`, { candidateName, sessionName })
        }
      }
    }
    return bMap
  }, [bookedCvsQuery.data, sessionMap])

  useEffect(() => {
    const list = availabilityQuery.data
    if (!list) return

    const keys = new Set<string>()
    const pad = (n: number) => String(n).padStart(2, '0')

    if (list.length > 0) {
      setActiveScheduleId(list[0].id)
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
  }, [availabilityQuery.data])

  useEffect(() => {
    if (
      availabilityQuery.isError &&
      !isRequestCanceled(availabilityQuery.error)
    ) {
      toast.error(
        extractApiErrorMessage(
          availabilityQuery.error,
          'Không thể tải danh sách khung giờ rảnh.',
        ),
      )
    }
  }, [
    availabilityQuery.isError,
    availabilityQuery.errorUpdatedAt,
    availabilityQuery.error,
  ])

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
    const booked = bookedInterviewsMap.get(slotKey)
    if (booked) {
      toast.info(
        booked.sessionName
          ? `Giờ này bạn đã có lịch phỏng vấn ứng viên (${booked.candidateName} - ${booked.sessionName}).`
          : `Giờ này bạn đã có lịch phỏng vấn ứng viên (${booked.candidateName}).`,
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
      void queryClient.invalidateQueries({
        queryKey: queryKeys.availability.mine(),
      })
      onScheduleChanged?.()
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(
          err,
          'Không thể lưu lịch rảnh. Vui lòng thử lại.',
        ),
      )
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
                <span>Lưu</span>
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
              <span>Khả dụng (Đã chọn)</span>
            </span>

            <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
              <span className="inline-block h-3.5 w-3.5 rounded border border-indigo-400 bg-indigo-100" />
              <span>Đã có lịch hẹn ứng viên</span>
            </span>

            <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
              <span className="inline-block h-3.5 w-3.5 rounded border border-stone-300 bg-white text-stone-400 text-[9px] font-bold text-center leading-3.5">
                +
              </span>
              <span>Chưa đăng ký</span>
            </span>
          </div>

          <span className="text-stone-400 dark:text-slate-500 italic text-[11px]">
            * Kéo chuột để chọn nhiều giờ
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
                      <p className="text-[11px] font-bold text-stone-900 dark:text-white uppercase tracking-wider">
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

                {/* Right-hand teal column header (GIỜ) */}
                <th className="w-16 py-3 px-1 text-center bg-[#0F766E] text-white font-bold tracking-wider text-[11px]">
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
                            bookedCandidate
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                              : isSelected
                                ? 'bg-emerald-500/25 ring-2 ring-inset ring-emerald-600 font-bold dark:bg-emerald-900/50'
                                : 'hover:bg-emerald-50/40 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          {/* Cell Content / Badges (booked takes priority over available) */}
                          {bookedCandidate ? (
                            <div
                              className="flex h-full w-full flex-col justify-center rounded-md border border-indigo-200 bg-indigo-100/70 px-1.5 text-[10px] font-medium text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                              title={
                                bookedCandidate.sessionName
                                  ? `${bookedCandidate.candidateName} — ${bookedCandidate.sessionName}`
                                  : bookedCandidate.candidateName
                              }
                            >
                              <span className="truncate font-semibold">
                                {bookedCandidate.candidateName}
                              </span>
                              {bookedCandidate.sessionName ? (
                                <span className="truncate text-[9px] opacity-80">
                                  {bookedCandidate.sessionName}
                                </span>
                              ) : null}
                            </div>
                          ) : isSelected ? (
                            <div className="flex h-full w-full flex-col items-center justify-center rounded-md bg-emerald-600 text-[10px] font-bold text-white shadow-xs">
                              <span>✓ Khả dụng</span>
                              <span className="text-[9px] opacity-90">
                                {hour}
                              </span>
                            </div>
                          ) : (
                            <div className="h-full w-full opacity-0 hover:opacity-100 flex items-center justify-center text-[10px] text-emerald-600 font-semibold">
                              + Khả dụng
                            </div>
                          )}
                        </td>
                      )
                    })}

                    {/* Right-hand Teal Hour Column */}
                    <td className="w-16 bg-[#0D9488] text-white text-center font-bold text-xs py-2 tracking-wide select-none border-b border-white/15">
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
                Có thay đổi chưa lưu. Nhấn &quot;Lưu&quot; để cập nhật.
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
                {isSaving ? 'Đang lưu...' : 'Lưu'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
