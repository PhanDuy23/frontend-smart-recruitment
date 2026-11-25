import { useEffect, useMemo, useState, type FC } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import { type CVDetail } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import {
  type AvailabilitySchedule,
  type AvailabilitySlot,
} from '@/domain/models/Availability'
import { recruitmentSessionsApi } from '@/infrastructure/services/recruitmentSessionsApi'
import HttpClient from '@/infrastructure/http/HttpClient'
import { toast } from 'sonner'

// ── Types & Constants ────────────────────────────────────────────────────────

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

export interface WeeklyScheduleCalendarModalProps {
  isOpen: boolean
  cv: CVDetail | null
  session?: RecruitmentSession | null
  otherBookedCvs?: CVDetail[]
  onClose: () => void
  onSuccess: (cvId: string, isoString: string | null, note?: string) => void
  onOpenInvitationEmail?: (cv: CVDetail, isoString: string) => void
}

function formatDateToIso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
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

const DAY_LABELS = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
]

export const WeeklyScheduleCalendarModal: FC<
  WeeklyScheduleCalendarModalProps
> = ({
  isOpen,
  cv,
  session,
  otherBookedCvs = [],
  onClose,
  onSuccess,
  onOpenInvitationEmail,
}) => {
  const { availabilityRepository, cvRepository } = useRepository()

  // Week navigation
  const [currentWeekRef, setCurrentWeekRef] = useState<Date>(new Date())

  // Selected Slot State
  const [selectedDate, setSelectedDate] = useState<string>('') // YYYY-MM-DD
  const [selectedHour, setSelectedHour] = useState<string>('09:00') // HH:mm
  const [internalNote, setInternalNote] = useState<string>('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Interviewer Selection State
  const [selectedInterviewerId, setSelectedInterviewerId] = useState<string>('')
  const [sessionSchedules, setSessionSchedules] = useState<AvailabilitySchedule[]>([])
  const [optionInterviewers, setOptionInterviewers] = useState<
    Array<{ id: string; fullname: string; email: string }>
  >([])
  const [loadingSchedules, setLoadingSchedules] = useState(false)

  // 7 Days of the currently viewed week
  const weekDays = useMemo(() => getWeekDays(currentWeekRef), [currentWeekRef])

  // Sync initial state when modal opens
  useEffect(() => {
    if (!isOpen || !cv) return

    // If candidate already has an interview schedule, prefill and jump to that week
    if (cv.interview_schedule) {
      const d = new Date(cv.interview_schedule)
      if (!Number.isNaN(d.getTime())) {
        setCurrentWeekRef(d)
        setSelectedDate(formatDateToIso(d))
        const pad = (n: number) => String(n).padStart(2, '0')
        setSelectedHour(`${pad(d.getHours())}:${pad(d.getMinutes())}`)
      }
    } else {
      // Default to tomorrow or next Monday at 09:00
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      setCurrentWeekRef(tomorrow)
      setSelectedDate(formatDateToIso(tomorrow))
      setSelectedHour('09:00')
    }

    setInternalNote(cv.note || '')
    setSelectedInterviewerId('')
  }, [isOpen, cv])

  // Load schedules and interviewers from API (strictly session-specific, never logged-in HR's own)
  useEffect(() => {
    if (!isOpen) return

    const controller = new AbortController()
    const fetchSchedulesAndInterviewers = async () => {
      setLoadingSchedules(true)
      try {
        // 1. Load session form options or fallback to users endpoint to get interviewers
        try {
          const opts = await recruitmentSessionsApi.options(controller.signal)
          if (!controller.signal.aborted && opts?.interviewers && opts.interviewers.length > 0) {
            setOptionInterviewers(opts.interviewers)
          } else {
            // Fallback to standard users endpoint if backend options doesn't include interviewers
            const client = HttpClient.getAxiosInstance()
            const usersRes = await client.get<any>('/api/v1/users/', { signal: controller.signal })
            const allUsers = usersRes.data?.data?.items || (Array.isArray(usersRes.data?.data) ? usersRes.data.data : [])
            const itUsers = allUsers.filter((u: any) => {
              const r = String(u.role?.name || u.role?.value || u.role || '').toLowerCase()
              return r.includes('interviewer') || r.includes('phỏng vấn')
            })
            if (!controller.signal.aborted && itUsers.length > 0) {
              setOptionInterviewers(
                itUsers.map((u: any) => ({
                  id: u.id,
                  fullname: u.fullname || u.email,
                  email: u.email,
                })),
              )
            }
          }
        } catch {
          // non-fatal if options fails
        }

        // 2. If session has an id, load session availability schedules
        if (session?.id) {
          try {
            const schedules = await availabilityRepository.listBySession(
              session.id,
              controller.signal,
            )
            if (!controller.signal.aborted) {
              setSessionSchedules(schedules || [])
            }
          } catch {
            // non-fatal if session has no availability
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingSchedules(false)
        }
      }
    }

    fetchSchedulesAndInterviewers()
    return () => controller.abort()
  }, [isOpen, session?.id, availabilityRepository])

  // Today marker
  const todayIso = formatDateToIso(new Date())

  // Fast mapping of booked slots for other candidates
  // key: "YYYY-MM-DD_HH:00" -> Candidate Name
  const bookedSlotsMap = useMemo(() => {
    const map = new Map<string, string>()
    if (!cv) return map
    for (const other of otherBookedCvs) {
      if (other.id !== cv.id && other.interview_schedule) {
        const d = new Date(other.interview_schedule)
        if (!Number.isNaN(d.getTime())) {
          const dateStr = formatDateToIso(d)
          const pad = (n: number) => String(n).padStart(2, '0')
          const key = `${dateStr}_${pad(d.getHours())}:00`
          map.set(key, other.candidate?.full_name || 'Ứng viên khác')
        }
      }
    }
    return map
  }, [otherBookedCvs, cv])

  // Aggregate interviewers list ONLY from valid interviewers in optionInterviewers
  const interviewersList = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; email?: string; slotCount: number }
    >()

    // 1. Add all from optionInterviewers (chỉ những ai có role Interviewer)
    for (const it of optionInterviewers) {
      map.set(it.id, {
        id: it.id,
        name: it.fullname || it.email,
        email: it.email,
        slotCount: 0,
      })
    }

    // 2. Only update slotCount for valid interviewers (loại bỏ hoàn toàn HR/Admin có lịch rảnh thử nghiệm)
    for (const sch of sessionSchedules) {
      const uid = sch.user_id
      if (!uid) continue
      const count = (sch.slots || []).length

      if (map.has(uid)) {
        const existing = map.get(uid)!
        existing.slotCount += count
        if (sch.user_fullname) existing.name = sch.user_fullname
        if (sch.user_email) existing.email = sch.user_email
      }
    }

    return Array.from(map.values())
  }, [optionInterviewers, sessionSchedules])

  // Selected interviewer object
  const selectedInterviewer = useMemo(() => {
    if (!selectedInterviewerId) return null
    return (
      interviewersList.find((i) => i.id === selectedInterviewerId) || null
    )
  }, [selectedInterviewerId, interviewersList])

  // Availability Slots: ONLY parsed when an interviewer is explicitly selected!
  // If no interviewer is selected, return empty array so NO free slots light up prematurely.
  const availSlots = useMemo(() => {
    if (!selectedInterviewerId) return []
    const slots: AvailabilitySlot[] = []
    for (const sch of sessionSchedules) {
      if (sch.user_id === selectedInterviewerId && sch.slots) {
        slots.push(...sch.slots)
      }
    }
    return slots
  }, [selectedInterviewerId, sessionSchedules])

  // Fast set of availability slots for the selected interviewer
  // key: "YYYY-MM-DD_HH:00"
  const availSlotsSet = useMemo(() => {
    const set = new Set<string>()
    for (const s of availSlots) {
      if (!s.slot_date || !s.start_time) continue
      const startH = parseInt(String(s.start_time).slice(0, 2), 10)
      const endH = s.end_time
        ? parseInt(String(s.end_time).slice(0, 2), 10)
        : startH + 1
      const pad = (n: number) => String(n).padStart(2, '0')
      for (let h = startH; h < endH; h++) {
        set.add(`${s.slot_date}_${pad(h)}:00`)
      }
    }
    return set
  }, [availSlots])

  // Active existing schedule for this candidate
  const currentCandidateScheduleIso = cv?.interview_schedule
    ? formatDateToIso(new Date(cv.interview_schedule))
    : null
  const currentCandidateScheduleHour = cv?.interview_schedule
    ? `${String(new Date(cv.interview_schedule).getHours()).padStart(2, '0')}:00`
    : null

  // Navigation handlers
  const handlePrevWeek = () => {
    const next = new Date(currentWeekRef)
    next.setDate(next.getDate() - 7)
    setCurrentWeekRef(next)
  }

  const handleNextWeek = () => {
    const next = new Date(currentWeekRef)
    next.setDate(next.getDate() + 7)
    setCurrentWeekRef(next)
  }

  const handleToday = () => {
    setCurrentWeekRef(new Date())
  }

  if (!isOpen || !cv) return null

  // Submit booking
  const handleConfirmBooking = async () => {
    if (!selectedDate || !selectedHour) {
      toast.error('Vui lòng chọn ngày và giờ phỏng vấn trên bảng lịch.')
      return
    }

    setIsSubmitting(true)
    try {
      const [hStr, mStr] = selectedHour.split(':')
      const targetDate = new Date(`${selectedDate}T00:00:00`)
      targetDate.setHours(parseInt(hStr, 10), parseInt(mStr || '0', 10), 0, 0)
      const isoString = targetDate.toISOString()

      // 1. Update CV interview schedule
      await cvRepository.updateInterviewSchedule(cv.id, isoString)

      // 2. If status was still draft or pending, auto upgrade to cv_passed
      if (cv.status !== 'cv_passed' && cv.status !== 'interview_passed') {
        try {
          await cvRepository.updateCvStatus(cv.id, 'cv_passed')
        } catch {
          // non-fatal
        }
      }

      // 3. Update internal note if changed
      let noteToSave = internalNote.trim()
      if (selectedInterviewer && !noteToSave.includes(selectedInterviewer.name)) {
        noteToSave = noteToSave
          ? `${noteToSave} [Người phỏng vấn: ${selectedInterviewer.name}]`
          : `[Người phỏng vấn: ${selectedInterviewer.name}]`
      }

      if (noteToSave !== (cv.note || '').trim()) {
        try {
          await cvRepository.updateCvNote(cv.id, noteToSave)
        } catch {
          // non-fatal
        }
      }

      toast.success(
        `Đã đặt lịch phỏng vấn cho "${cv.candidate?.full_name || 'Ứng viên'}" vào lúc ${selectedHour} ngày ${selectedDate}!`,
      )
      const updatedCv: CVDetail = {
        ...cv,
        interview_schedule: isoString,
        status:
          cv.status !== 'cv_passed' && cv.status !== 'interview_passed'
            ? 'cv_passed'
            : cv.status,
        note: noteToSave || cv.note,
      }
      onSuccess(cv.id, isoString, noteToSave || undefined)
      onClose()
      onOpenInvitationEmail?.(updatedCv, isoString)
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể đặt lịch phỏng vấn.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Clear booking
  const handleCancelBooking = async () => {
    setIsSubmitting(true)
    try {
      await cvRepository.updateInterviewSchedule(cv.id, null)
      toast.info('Đã hủy lịch phỏng vấn của ứng viên.')
      onSuccess(cv.id, null, internalNote)
      onClose()
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể hủy lịch phỏng vấn.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const weekRangeLabel = `${formatDateToIso(weekDays[0])} — ${formatDateToIso(weekDays[6])}`

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-900/70 p-2 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 flex h-[94vh] w-full max-w-[1380px] flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white font-sans shadow-2xl dark:border-[#222E42] dark:bg-[#0B0F17] dark:text-slate-100">
        {/* ── Top Header Bar ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-6 py-4 dark:border-slate-800 dark:bg-[#131926]">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-xl text-white shadow-md">
              📅
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-stone-900 dark:text-white">
                  Đặt lịch phỏng vấn ứng viên
                </h2>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {cv.candidate?.full_name || 'Ứng viên'}
                </span>
                {session && (
                  <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-semibold text-stone-700 dark:bg-slate-800 dark:text-slate-300">
                    Phiên: #{session.intake_code || session.jd_role}
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                Nhấp vào ô khung giờ trên bảng 7 ngày bên dưới để chọn lịch
                phỏng vấn phù hợp.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Week navigation buttons */}
            <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white p-1 shadow-xs dark:border-slate-700 dark:bg-slate-800">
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
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 transition cursor-pointer"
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

            <span className="text-xs font-bold text-stone-700 dark:text-slate-300 hidden md:inline-block px-2">
              {weekRangeLabel}
            </span>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-stone-400 hover:bg-stone-200 hover:text-stone-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition"
              aria-label="Đóng modal"
            >
              ✕
            </button>
          </div>
        </div>

        {/* ── Main Layout: Calendar Table (Left/Center) + Booking Panel (Right) ── */}
        <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
          {/* 1. 7-Day Calendar Grid (matching media_1794672410382_4f3aba7d.png) */}
          <div className="flex-1 overflow-auto border-r border-stone-200 dark:border-slate-800 p-4">
            {/* Legend / Guidance badges */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
                  <span className="h-3 w-3 rounded border border-emerald-500 bg-emerald-500/20" />
                  {selectedInterviewer
                    ? `Lịch rảnh: ${selectedInterviewer.name} (${availSlots.length} ô)`
                    : 'Lịch rảnh PV (chưa chọn PV viên)'}
                </span>
                <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
                  <span className="h-3 w-3 rounded border border-indigo-400 bg-indigo-500/20" />
                  Đã có lịch PV khác
                </span>
                <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
                  <span className="h-3 w-3 rounded border border-amber-500 bg-amber-500/30" />
                  Lịch hiện tại của ứng viên
                </span>
                <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
                  <span className="h-3 w-3 rounded ring-2 ring-emerald-600 bg-emerald-500/40" />
                  Đang chọn
                </span>
              </div>

              {loadingSchedules && (
                <span className="text-[11px] text-emerald-600 animate-pulse font-medium">
                  Đang tải danh sách lịch phỏng vấn...
                </span>
              )}
            </div>

            {/* The 7-Day Table */}
            <div className="min-w-[760px] overflow-hidden rounded-2xl border border-stone-300 bg-white shadow-sm dark:border-slate-700 dark:bg-[#0f172a]">
              <table className="w-full border-collapse text-xs table-fixed">
                <thead>
                  <tr className="border-b border-stone-300 bg-stone-100/90 dark:border-slate-700 dark:bg-slate-800">
                    {/* 7 Days Columns */}
                    {weekDays.map((dayDate, i) => {
                      const dayIso = formatDateToIso(dayDate)
                      const isToday = dayIso === todayIso
                      const isColSelected = dayIso === selectedDate
                      const dateShort = `${String(dayDate.getDate()).padStart(2, '0')}/${String(dayDate.getMonth() + 1).padStart(2, '0')}`

                      return (
                        <th
                          key={dayIso}
                          className={`py-3 px-2 text-center border-r border-stone-200 dark:border-slate-700 transition ${
                            isColSelected
                              ? 'bg-emerald-50/80 dark:bg-emerald-950/40'
                              : ''
                          }`}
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

                    {/* Right-hand red column header (as in the screenshot) */}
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
                          const isAvailable = availSlotsSet.has(slotKey)
                          const bookedCandidate = bookedSlotsMap.get(slotKey)
                          const isCurrentCandidate =
                            dayIso === currentCandidateScheduleIso &&
                            hour === currentCandidateScheduleHour
                          const isSelected =
                            dayIso === selectedDate && hour === selectedHour

                          return (
                            <td
                              key={slotKey}
                              onClick={() => {
                                setSelectedDate(dayIso)
                                setSelectedHour(hour)
                              }}
                              className={`relative h-12 border-r border-stone-200 p-1 transition cursor-pointer select-none dark:border-slate-800 ${
                                isSelected
                                  ? 'bg-emerald-500/25 ring-2 ring-inset ring-emerald-600 font-bold dark:bg-emerald-900/50'
                                  : isCurrentCandidate
                                    ? 'bg-amber-100/90 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                                    : bookedCandidate
                                      ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                                      : isAvailable
                                        ? 'bg-emerald-500/10 hover:bg-emerald-500/20 dark:bg-emerald-950/30'
                                        : 'hover:bg-stone-100 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              {/* Cell Content / Badges */}
                              {isSelected ? (
                                <div className="flex h-full w-full flex-col items-center justify-center rounded-md bg-emerald-600 text-[10px] font-bold text-white shadow-xs">
                                  <span>✓ Chọn</span>
                                  <span>{hour}</span>
                                </div>
                              ) : isCurrentCandidate ? (
                                <div className="flex h-full w-full flex-col justify-center rounded-md border border-amber-400 bg-amber-200/60 px-1 text-[10px] font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-900/60 dark:text-amber-200">
                                  <span className="truncate">★ Lịch hẹn</span>
                                  <span className="text-[9px] opacity-80">
                                    của ứng viên
                                  </span>
                                </div>
                              ) : bookedCandidate ? (
                                <div
                                  className="flex h-full w-full flex-col justify-center rounded-md border border-indigo-200 bg-indigo-100/70 px-1 text-[10px] font-medium text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                                  title={`Đã có lịch: ${bookedCandidate}`}
                                >
                                  <span className="truncate font-semibold">
                                    Đã có lịch
                                  </span>
                                  <span className="truncate text-[9px] opacity-80">
                                    {bookedCandidate}
                                  </span>
                                </div>
                              ) : isAvailable ? (
                                <div className="flex h-full w-full items-center justify-center rounded-md border border-dashed border-emerald-400 bg-emerald-100/40 text-[10px] font-semibold text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                  <span>Lịch rảnh PV</span>
                                </div>
                              ) : (
                                <div className="h-full w-full opacity-0 hover:opacity-100 flex items-center justify-center text-[10px] text-stone-400">
                                  + Chọn
                                </div>
                              )}
                            </td>
                          )
                        })}

                        {/* Right-hand Red Hour Column (matching user's screenshot exactly!) */}
                        <td className="w-16 bg-[#8b1522] text-white text-center font-bold text-xs py-2 tracking-wide select-none">
                          {hour}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Booking Details & API Form Panel (Right Side) */}
          <div className="w-full lg:w-96 shrink-0 bg-stone-50 p-6 overflow-y-auto border-t lg:border-t-0 border-stone-200 dark:border-slate-800 dark:bg-[#0f172a]">
            <div className="space-y-5">
              {/* Candidate Card Summary */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-700 dark:bg-slate-800/80">
                <p className="text-[11px] font-bold text-stone-400 dark:text-slate-400 uppercase tracking-wide">
                  HỒ SƠ ỨNG VIÊN
                </p>
                <h3 className="mt-1 text-base font-bold text-stone-900 dark:text-white">
                  {cv.candidate?.full_name || 'Ứng viên'}
                </h3>
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {cv.title || 'Vị trí ứng tuyển'}
                </p>
                <div className="mt-2 space-y-1 text-xs text-stone-600 dark:text-slate-300">
                  {cv.candidate?.email && (
                    <p className="truncate">✉ {cv.candidate.email}</p>
                  )}
                  {cv.candidate?.phone_number && (
                    <p>📞 {cv.candidate.phone_number}</p>
                  )}
                </div>
              </div>

              {/* Interviewer Assignment Section */}
              <div>
                <select
                  aria-label="Chọn người phỏng vấn"
                  value={selectedInterviewerId}
                  onChange={(e) => setSelectedInterviewerId(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">-- Chọn Người phỏng vấn --</option>
                  {interviewersList.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name} {it.email ? `(${it.email})` : ''} — {it.slotCount > 0 ? `${it.slotCount} khung giờ rảnh` : 'Chưa có lịch rảnh'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Booking Slot Information */}
              <div className="space-y-4">
                {/* Selected Date & Start Time */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/40">
                  <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 uppercase">
                    Thời gian phỏng vấn đã chọn:
                  </p>
                  <p className="mt-1 text-base font-bold text-emerald-900 dark:text-emerald-200">
                    {selectedHour}
                  </p>
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {selectedDate
                      ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                          'vi-VN',
                          {
                            weekday: 'long',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          },
                        )
                      : 'Chưa chọn ngày'}
                  </p>
                </div>

                {/* Internal Notes */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1.5">
                    Ghi chú nội bộ cho buổi phỏng vấn:
                  </label>
                  <textarea
                    rows={3}
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="VD: Phỏng vấn kỹ thuật vòng 1, chuẩn bị bài test thuật toán..."
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Action buttons */}
                <div className="pt-2 space-y-2">
                  <button
                    type="button"
                    disabled={isSubmitting || !selectedDate || !selectedHour}
                    onClick={handleConfirmBooking}
                    className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-500 transition cursor-pointer disabled:opacity-50 text-center"
                  >
                    {isSubmitting
                      ? 'Đang lưu lịch phỏng vấn...'
                      : 'Xác nhận đặt lịch phỏng vấn'}
                  </button>

                  {cv.interview_schedule && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleCancelBooking}
                      className="w-full rounded-xl border border-rose-200 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40 transition cursor-pointer disabled:opacity-50"
                    >
                      Hủy lịch phỏng vấn hiện tại
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
export default WeeklyScheduleCalendarModal

