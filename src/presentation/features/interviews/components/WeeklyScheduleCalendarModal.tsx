// Modal đặt lịch phỏng vấn theo tuần gồm 2 tab: chọn lịch và soạn thư mời.
import { useEffect, useMemo, useRef, useState, type FC } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { getRolePermissions } from '@/shared/permissions'
import { type CVDetail } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { type AvailabilitySlot } from '@/domain/models/Availability'
import { usersApi } from '@/infrastructure/services/usersApi'
import { queryKeys } from '@/shared/queryKeys'
import { toast } from 'sonner'
import { extractApiErrorMessage } from '@/shared/errors'
import {
  formatDateToIso,
  getWeekDays,
} from '../utils/calendarUtils'
import { useCandidateEmailComposer } from '@/presentation/components/editor/useCandidateEmailComposer'
import {
  WeeklyScheduleGridTab,
  type BookedSlotInfo,
} from './weekly/WeeklyScheduleGridTab'
import { InterviewInviteEmailTab } from './weekly/InterviewInviteEmailTab'

// ── Types & Constants ────────────────────────────────────────────────────────

export interface WeeklyScheduleCalendarModalProps {
  isOpen: boolean
  cv: CVDetail | null
  session?: RecruitmentSession | null
  sessionMap?: Map<string, RecruitmentSession>
  otherBookedCvs?: CVDetail[]
  initialTab?: 'schedule' | 'email'
  onClose: () => void
  onSuccess: (
    cvId: string,
    isoString: string | null,
    note?: string,
    scheduleMeta?: {
      interview_mode?: string | null
      interview_location?: string | null
    },
  ) => void
}

const DEFAULT_ONLINE_LOCATION = 'https://meet.google.com/abc-defg-hij'
const DEFAULT_OFFLINE_LOCATION =
  'Tầng 8, Tòa nhà Innovation, 123 Phố Duy Tân, Cầu Giấy, Hà Nội'
const DEFAULT_INTERVIEW_SUBJECT =
  'Thư mời phỏng vấn — {{position}} | {{company_name}}'
const DEFAULT_INTERVIEW_BODY = `Chào {{candidate_name}},

Cảm ơn bạn đã ứng tuyển vị trí {{position}} tại {{company_name}}. Chúng tôi trân trọng thông báo bạn đã vượt qua vòng hồ sơ và kính mời bạn tham dự phỏng vấn.

Thông tin lịch phỏng vấn đã trao đổi:
{{interview_schedule}}
Hình thức: {{interview_mode}}
Địa điểm / Link họp: {{interview_location}}

Nếu cần hỗ trợ hoặc thay đổi lịch, vui lòng phản hồi email này.

Trân trọng,
{{company_signature}}`

export const WeeklyScheduleCalendarModal: FC<
  WeeklyScheduleCalendarModalProps
> = ({
  isOpen,
  cv,
  session,
  sessionMap,
  otherBookedCvs = [],
  initialTab = 'schedule',
  onClose,
  onSuccess,
}) => {
  const {
    availabilityRepository,
    cvRepository,
    recruitmentSessionRepository,
  } = useRepository()

  const { user } = useAuth()
  const canSendInvitationEmail = getRolePermissions(
    user?.role,
  ).canSendCandidateEmail
  const [activeTab, setActiveTab] = useState<'schedule' | 'email'>('schedule')

  // Week navigation
  const [currentWeekRef, setCurrentWeekRef] = useState<Date>(new Date())

  // Selected Slot State
  const [selectedDate, setSelectedDate] = useState<string>('') // YYYY-MM-DD
  const [selectedHour, setSelectedHour] = useState<string>('09:00') // HH:mm
  const [interviewMode, setInterviewMode] = useState<'ONLINE' | 'OFFLINE'>(
    'ONLINE',
  )
  const [interviewLocation, setInterviewLocation] = useState<string>(
    DEFAULT_ONLINE_LOCATION,
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [sendEmailImmediately, setSendEmailImmediately] = useState(false)

  // Interviewer Selection State
  const [selectedInterviewerId, setSelectedInterviewerId] = useState<string>('')
  const targetSessionId = session?.id || cv?.recruitment_session_id || ''

  const interviewersQuery = useQuery({
    queryKey: ['weekly-modal-interviewers'],
    enabled: isOpen,
    retry: false,
    queryFn: async ({ signal }) => {
      const opts = await recruitmentSessionRepository.options(signal)
      if (Array.isArray(opts?.interviewers)) {
        return opts.interviewers
      }
      return usersApi.listInterviewers(signal)
    },
  })

  const sessionSchedulesQuery = useQuery({
    queryKey: queryKeys.availability.bySession(targetSessionId),
    enabled: isOpen && Boolean(targetSessionId),
    retry: false,
    queryFn: ({ signal }) =>
      availabilityRepository.listBySession(targetSessionId, signal),
  })

  const optionInterviewers = interviewersQuery.data ?? []
  const loadingInterviewers = interviewersQuery.isLoading
  const interviewersError = interviewersQuery.isError
    ? extractApiErrorMessage(
        interviewersQuery.error,
        'Không tải được danh sách người phỏng vấn.',
      )
    : null
  const sessionSchedules = sessionSchedulesQuery.data ?? []
  const loadingSchedules =
    sessionSchedulesQuery.isLoading || interviewersQuery.isLoading

  const initializedOpenKeyRef = useRef<string | null>(null)

  // 7 Days of the currently viewed week
  const weekDays = useMemo(() => getWeekDays(currentWeekRef), [currentWeekRef])

  // Sync initial state only when modal opens for a CV (not when cv updates after booking)
  useEffect(() => {
    if (!isOpen || !cv) {
      initializedOpenKeyRef.current = null
      return
    }

    const openKey = `${cv.id}:${canSendInvitationEmail ? initialTab : 'schedule'}`
    if (initializedOpenKeyRef.current === openKey) return
    initializedOpenKeyRef.current = openKey

    setActiveTab(canSendInvitationEmail ? initialTab : 'schedule')

    // If candidate already has an interview schedule, jump calendar view to that week
    if (cv.interview_schedule) {
      const d = new Date(cv.interview_schedule)
      if (!Number.isNaN(d.getTime())) {
        setCurrentWeekRef(d)
      }
    } else {
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      setCurrentWeekRef(tomorrow)
    }

    // Require HR to pick an interviewer and click an available slot explicitly
    setSelectedDate('')
    setSelectedHour('')
    setSelectedInterviewerId('')
    setSendEmailImmediately(false)

    const initialMode =
      String(cv.interview_mode || '').toUpperCase() === 'OFFLINE'
        ? 'OFFLINE'
        : 'ONLINE'
    setInterviewMode(initialMode)
    setInterviewLocation(
      cv.interview_location ||
        (initialMode === 'OFFLINE'
          ? DEFAULT_OFFLINE_LOCATION
          : DEFAULT_ONLINE_LOCATION),
    )
  }, [isOpen, cv, initialTab, canSendInvitationEmail])

  const extraInterviewVariables = useMemo<Record<string, string>>(() => {
    const candidateName = cv?.candidate?.full_name || cv?.title || 'Ứng viên'
    const candidateEmail = cv?.candidate?.email || 'ungvien@example.com'
    const candidatePhone = cv?.candidate?.phone_number || ''
    const positionTitle = cv?.title || session?.jd_role || 'Vị trí phỏng vấn'

    let formattedSchedule = 'Sẽ thông báo chi tiết'
    if (selectedDate && selectedHour) {
      const d = new Date(`${selectedDate}T00:00:00`)
      const dateStr = !isNaN(d.getTime())
        ? d.toLocaleDateString('vi-VN', {
            weekday: 'long',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          })
        : selectedDate
      formattedSchedule = `${selectedHour} — ${dateStr}`
    } else if (cv?.interview_schedule) {
      const d = new Date(cv.interview_schedule)
      formattedSchedule = !isNaN(d.getTime())
        ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} — ${d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}`
        : cv.interview_schedule
    }

    const modeDisplay =
      interviewMode === 'OFFLINE'
        ? 'Phỏng vấn trực tiếp tại văn phòng'
        : 'Trực tuyến qua Google Meet'
    const fallbackLocation =
      interviewMode === 'OFFLINE'
        ? DEFAULT_OFFLINE_LOCATION
        : `Link Google Meet: ${DEFAULT_ONLINE_LOCATION}`
    const trimmedLoc = interviewLocation.trim()
    const locationDisplay = trimmedLoc
      ? interviewMode === 'ONLINE' && /^https?:\/\//i.test(trimmedLoc)
        ? `Link Google Meet: ${trimmedLoc}`
        : trimmedLoc
      : fallbackLocation

    return {
      candidate_name: candidateName,
      candidate_email: candidateEmail,
      candidate_phone: candidatePhone,
      position: positionTitle,
      interview_mode: modeDisplay,
      interview_location: locationDisplay,
      interview_schedule: formattedSchedule,
      interview_time: formattedSchedule,
    }
  }, [cv, session, selectedDate, selectedHour, interviewMode, interviewLocation])

  const composer = useCandidateEmailComposer({
    isOpen,
    isEmailTabActive: activeTab === 'email',
    enabled: canSendInvitationEmail,
    cvId: cv?.id,
    initialRecipient: cv?.candidate?.email || '',
    templateKind: 'INTERVIEW_INVITATION',
    defaultSubject: DEFAULT_INTERVIEW_SUBJECT,
    defaultBody: DEFAULT_INTERVIEW_BODY,
    extraVariables: extraInterviewVariables,
    defaultCompanyAddress: DEFAULT_OFFLINE_LOCATION,
    defaultHrName: session?.assigned_hr_name || 'Bộ phận Tuyển dụng',
    sendErrorFallback: 'Không thể gửi thư mời phỏng vấn.',
    onSendSuccess: () => {
      toast.success('Đã gửi thư mời phỏng vấn tới ứng viên thành công!')
      onClose()
    },
  })

  // Today marker
  const todayIso = formatDateToIso(new Date())

  // Aggregate interviewers list ONLY from valid interviewers in optionInterviewers
  const interviewersList = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; email?: string; slotCount: number }
    >()

    // 1. Add all from optionInterviewers (chỉ những ai có role Interviewer)
    for (const it of optionInterviewers) {
      map.set(it.id.toLowerCase(), {
        id: it.id,
        name: it.fullname || it.email,
        email: it.email,
        slotCount: 0,
      })
    }

    // 2. Only update slotCount for valid interviewers (loại bỏ hoàn toàn HR/Admin có lịch rảnh thử nghiệm)
    for (const sch of sessionSchedules) {
      const uid = sch.user_id?.toLowerCase()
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
    const targetId = selectedInterviewerId.toLowerCase()
    return (
      interviewersList.find((i) => i.id.toLowerCase() === targetId) || null
    )
  }, [selectedInterviewerId, interviewersList])

  // Availability Slots: ONLY parsed when an interviewer is explicitly selected!
  // If no interviewer is selected, return empty array so NO free slots light up prematurely.
  const availSlots = useMemo(() => {
    if (!selectedInterviewerId) return []
    const targetId = selectedInterviewerId.toLowerCase()
    const slots: AvailabilitySlot[] = []
    for (const sch of sessionSchedules) {
      if (sch.user_id?.toLowerCase() === targetId && sch.slots) {
        slots.push(...sch.slots)
      }
    }
    return slots
  }, [selectedInterviewerId, sessionSchedules])

  // Fast set of availability slots for the selected interviewer
  // key: "YYYY-MM-DD_HH:00"
  const availSlotsSet = useMemo(() => {
    const set = new Set<string>()
    const pad = (n: number) => String(n).padStart(2, '0')
    for (const s of availSlots) {
      if (!s.slot_date || !s.start_time) continue
      const slotDate = String(s.slot_date).slice(0, 10)
      const startParts = String(s.start_time).split(':')
      const startH = parseInt(startParts[0], 10)
      if (Number.isNaN(startH)) continue

      let endH = startH + 1
      if (s.end_time) {
        const endParts = String(s.end_time).split(':')
        const rawEndH = parseInt(endParts[0], 10)
        const rawEndM = parseInt(endParts[1] || '0', 10) || 0
        if (!Number.isNaN(rawEndH)) {
          endH = rawEndM > 0 ? rawEndH + 1 : rawEndH
        }
      }

      for (let h = startH; h < endH; h++) {
        set.add(`${slotDate}_${pad(h)}:00`)
      }
    }
    return set
  }, [availSlots])

  // Fast mapping of booked slots belonging to the selected interviewer
  // key: "YYYY-MM-DD_HH:00" -> { candidateName, sessionName }
  const bookedSlotsMap = useMemo(() => {
    const map = new Map<string, BookedSlotInfo>()
    if (!cv || !selectedInterviewerId) return map

    const selectedTokens = [
      selectedInterviewer?.id,
      selectedInterviewer?.name,
      selectedInterviewer?.email,
    ]
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim().toLowerCase())

    const otherInterviewerTokens = interviewersList
      .filter((i) => i.id.toLowerCase() !== selectedInterviewerId.toLowerCase())
      .flatMap((i) => [i.id, i.name, i.email])
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim().toLowerCase())

    const pad = (n: number) => String(n).padStart(2, '0')
    for (const other of otherBookedCvs) {
      if (other.id === cv.id || !other.interview_schedule) continue

      const d = new Date(other.interview_schedule)
      if (Number.isNaN(d.getTime())) continue

      const noteLower = (other.note || '').toLowerCase()
      const explicitlyMatchedSelected =
        Boolean(noteLower) &&
        selectedTokens.some((tok) => noteLower.includes(tok))

      const dateStr = formatDateToIso(d)
      const key = `${dateStr}_${pad(d.getHours())}:00`

      if (!explicitlyMatchedSelected) {
        if (
          targetSessionId &&
          other.recruitment_session_id &&
          other.recruitment_session_id !== targetSessionId
        ) {
          continue
        }
        const assignedToAnother =
          Boolean(noteLower) &&
          otherInterviewerTokens.some((tok) => noteLower.includes(tok))
        if (assignedToAnother || !availSlotsSet.has(key)) {
          continue
        }
      }

      const resolvedSession = other.recruitment_session_id
        ? (sessionMap?.get(other.recruitment_session_id) ??
          (session?.id === other.recruitment_session_id ? session : undefined))
        : undefined
      map.set(key, {
        candidateName: other.candidate?.full_name || 'Ứng viên khác',
        sessionName:
          resolvedSession?.jd_role?.trim() ||
          resolvedSession?.intake_code?.trim() ||
          '',
      })
    }
    return map
  }, [
    otherBookedCvs,
    cv,
    selectedInterviewerId,
    selectedInterviewer,
    interviewersList,
    targetSessionId,
    availSlotsSet,
    sessionMap,
    session,
  ])

  const earliestAvailDate = useMemo(() => {
    const dates = availSlots
      .map((s) => (s.slot_date ? String(s.slot_date).slice(0, 10) : ''))
      .filter(Boolean)
      .sort()
    return dates[0] || null
  }, [availSlots])

  const hasAvailInVisibleWeek = useMemo(() => {
    if (availSlotsSet.size === 0) return false
    const visibleDates = new Set(weekDays.map((d) => formatDateToIso(d)))
    for (const key of availSlotsSet) {
      const datePart = key.slice(0, 10)
      if (visibleDates.has(datePart)) return true
    }
    return false
  }, [availSlotsSet, weekDays])

  const selectedSlotKey =
    selectedDate && selectedHour ? `${selectedDate}_${selectedHour}` : ''
  const isSelectedSlotValid = Boolean(
    selectedInterviewerId && selectedSlotKey && availSlotsSet.has(selectedSlotKey),
  )

  // Clear selected slot if interviewer changes or slot is no longer available
  useEffect(() => {
    if (!selectedDate && !selectedHour) return
    const key = selectedDate && selectedHour ? `${selectedDate}_${selectedHour}` : ''
    if (!selectedInterviewerId || !key || !availSlotsSet.has(key)) {
      setSelectedDate('')
      setSelectedHour('')
    }
  }, [selectedInterviewerId, availSlotsSet, selectedDate, selectedHour])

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
    if (!selectedInterviewerId) {
      toast.error('Vui lòng chọn người phỏng vấn.')
      return
    }
    if (!selectedDate || !selectedHour) {
      toast.error('Vui lòng chọn khung giờ thuộc lịch rảnh của người phỏng vấn.')
      return
    }
    if (!availSlotsSet.has(`${selectedDate}_${selectedHour}`)) {
      toast.error('Không thể đặt lịch ngoài khung giờ rảnh của người phỏng vấn.')
      return
    }

    setIsSubmitting(true)
    try {
      const [hStr, mStr] = selectedHour.split(':')
      const targetDate = new Date(`${selectedDate}T00:00:00`)
      targetDate.setHours(parseInt(hStr, 10), parseInt(mStr || '0', 10), 0, 0)
      const isoString = targetDate.toISOString()

      const trimmedLocation =
        interviewLocation.trim() ||
        (interviewMode === 'ONLINE'
          ? DEFAULT_ONLINE_LOCATION
          : DEFAULT_OFFLINE_LOCATION)

      // 1. Update CV interview schedule & format
      await cvRepository.updateInterviewSchedule(cv.id, isoString, {
        interview_mode: interviewMode,
        interview_location: trimmedLocation,
      })

      // 2. If status was still draft or active, auto upgrade to CV_PASSED
      const currentStatus = (cv.status || '').toUpperCase()
      if (
        currentStatus !== 'CV_PASSED' &&
        currentStatus !== 'INTERVIEW_PASSED' &&
        currentStatus !== 'HIRED'
      ) {
        try {
          await cvRepository.updateCvStatus(cv.id, 'CV_PASSED')
        } catch {
          // non-fatal
        }
      }

      onSuccess(cv.id, isoString, undefined, {
        interview_mode: interviewMode,
        interview_location: trimmedLocation,
      })

      if (canSendInvitationEmail && sendEmailImmediately) {
        const sent = await composer.sendEmailDirect()
        if (sent) {
          toast.success(
            `Đã đặt lịch và gửi thư mời phỏng vấn tới ${composer.recipient.trim()}!`,
            { duration: 5000 },
          )
          onClose()
        } else {
          setActiveTab('email')
        }
      } else {
        toast.success(
          `Đã đặt lịch phỏng vấn cho "${cv.candidate?.full_name || 'Ứng viên'}" vào lúc ${selectedHour} ngày ${selectedDate}!`,
        )
        // Chuyển trực tiếp sang tab Soạn thư mời (nếu có quyền gửi mail)
        if (canSendInvitationEmail) {
          setActiveTab('email')
        } else {
          onClose()
        }
      }
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể đặt lịch phỏng vấn.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // Quick action helpers for template editor
  const handleQuickFillGoogleMeet = () => {
    let nextBody = composer.body
    if (nextBody.includes('{{interview_mode}}')) {
      nextBody = nextBody.replace(
        /\{\{\s*interview_mode\s*\}\}/g,
        'Trực tuyến qua Google Meet',
      )
    }
    if (nextBody.includes('{{interview_location}}')) {
      nextBody = nextBody.replace(
        /\{\{\s*interview_location\s*\}\}/g,
        'Link Google Meet: https://meet.google.com/abc-defg-hij',
      )
    }
    if (!nextBody.includes('https://meet.google.com')) {
      nextBody +=
        '\nHình thức: Trực tuyến qua Google Meet\nĐịa điểm / Link họp: Link Google Meet: https://meet.google.com/abc-defg-hij'
    }
    composer.replaceBody(nextBody)
    toast.success('Đã chèn thông tin Google Meet vào nội dung!')
  }

  const handleQuickFillOffice = () => {
    let nextBody = composer.body
    if (nextBody.includes('{{interview_mode}}')) {
      nextBody = nextBody.replace(
        /\{\{\s*interview_mode\s*\}\}/g,
        'Phỏng vấn trực tiếp tại văn phòng',
      )
    }
    if (nextBody.includes('{{interview_location}}')) {
      nextBody = nextBody.replace(
        /\{\{\s*interview_location\s*\}\}/g,
        DEFAULT_OFFLINE_LOCATION,
      )
    }
    if (!nextBody.includes('Tầng 8, Tòa nhà Innovation')) {
      nextBody += `\nHình thức: Phỏng vấn trực tiếp tại văn phòng\nĐịa điểm: ${DEFAULT_OFFLINE_LOCATION}`
    }
    composer.replaceBody(nextBody)
    toast.success('Đã chèn địa chỉ văn phòng vào nội dung!')
  }

  // Clear booking
  const handleCancelBooking = async () => {
    setIsSubmitting(true)
    try {
      await cvRepository.updateInterviewSchedule(cv.id, null, {
        interview_mode: null,
        interview_location: null,
      })
      toast.info('Đã hủy lịch phỏng vấn của ứng viên.')
      onSuccess(cv.id, null, undefined, {
        interview_mode: null,
        interview_location: null,
      })
      onClose()
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể hủy lịch phỏng vấn.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-900/70 p-2 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 flex h-[94vh] w-full max-w-[1380px] flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white font-sans shadow-2xl dark:border-[#222E42] dark:bg-[#0B0F17] dark:text-slate-100">
        {/* ── Top Header Bar ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-6 py-4 dark:border-slate-800 dark:bg-[#131926] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-stone-900 dark:text-white">
                Đặt lịch phỏng vấn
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

        {/* ── Tab Navigation ── */}
        <div className="shrink-0 flex border-b border-stone-200 dark:border-slate-800 px-6 bg-stone-100/60 dark:bg-[#131926]">
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition cursor-pointer ${
              activeTab === 'schedule'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            1. Lịch phỏng vấn
          </button>
          {canSendInvitationEmail && (
            <button
              type="button"
              onClick={() => setActiveTab('email')}
              className={`py-3 px-4 text-xs font-bold border-b-2 transition cursor-pointer ${
                activeTab === 'email'
                  ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                  : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              2. Soạn thư mời
            </button>
          )}
        </div>

        {/* ── Main Layout: Calendar Table (Left/Center) + Booking Panel (Right) ── */}
        {activeTab === 'schedule' && (
          <WeeklyScheduleGridTab
            cv={cv}
            weekDays={weekDays}
            todayIso={todayIso}
            selectedDate={selectedDate}
            selectedHour={selectedHour}
            selectedInterviewerId={selectedInterviewerId}
            selectedInterviewer={selectedInterviewer}
            interviewersList={interviewersList}
            loadingInterviewers={loadingInterviewers}
            interviewersError={interviewersError}
            loadingSchedules={loadingSchedules}
            availSlotsSet={availSlotsSet}
            bookedSlotsMap={bookedSlotsMap}
            currentCandidateScheduleIso={currentCandidateScheduleIso}
            currentCandidateScheduleHour={currentCandidateScheduleHour}
            hasAvailInVisibleWeek={hasAvailInVisibleWeek}
            earliestAvailDate={earliestAvailDate}
            interviewMode={interviewMode}
            interviewLocation={interviewLocation}
            isSubmitting={isSubmitting}
            isSendingEmail={composer.isSendingEmail}
            canSendInvitationEmail={canSendInvitationEmail}
            sendEmailImmediately={sendEmailImmediately}
            isSelectedSlotValid={isSelectedSlotValid}
            defaultOnlineLocation={DEFAULT_ONLINE_LOCATION}
            defaultOfflineLocation={DEFAULT_OFFLINE_LOCATION}
            onSelectSlot={(dayIso, hour) => {
              setSelectedDate(dayIso)
              setSelectedHour(hour)
            }}
            onChangeInterviewerId={setSelectedInterviewerId}
            onJumpToDate={setCurrentWeekRef}
            onChangeInterviewMode={setInterviewMode}
            onChangeInterviewLocation={setInterviewLocation}
            onChangeSendEmailImmediately={setSendEmailImmediately}
            onConfirmBooking={handleConfirmBooking}
            onCancelBooking={handleCancelBooking}
          />
        )}

        {/* ── Tab 2: Soạn thư mời phỏng vấn ── */}
        {canSendInvitationEmail && activeTab === 'email' && (
          <InterviewInviteEmailTab
            cv={cv}
            selectedDate={selectedDate}
            selectedHour={selectedHour}
            resolvedVariables={composer.resolvedVariables}
            templates={composer.templates}
            selectedTemplateId={composer.selectedTemplateId}
            loadingTemplates={composer.loadingTemplates}
            recipient={composer.recipient}
            subject={composer.subject}
            body={composer.body}
            emailViewMode={composer.emailViewMode}
            isSendingEmail={composer.isSendingEmail}
            editorRef={composer.editorRef}
            onBackToSchedule={() => setActiveTab('schedule')}
            onChangeTemplateId={composer.setSelectedTemplateId}
            onChangeRecipient={composer.setRecipient}
            onChangeSubject={composer.setSubject}
            onChangeBody={composer.setBody}
            onChangeEmailViewMode={composer.setEmailViewMode}
            onQuickFillGoogleMeet={handleQuickFillGoogleMeet}
            onQuickFillOffice={handleQuickFillOffice}
            onFillAllData={composer.handleFillAllData}
            onInsertVariable={composer.handleInsertVariable}
            onClose={onClose}
            onSendEmail={composer.handleSendEmail}
          />
        )}
      </div>
    </div>
  )
}
export default WeeklyScheduleCalendarModal

