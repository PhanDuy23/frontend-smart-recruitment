import { useEffect, useMemo, useRef, useState, type FC } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import { type CVDetail } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import {
  type AvailabilitySchedule,
  type AvailabilitySlot,
} from '@/domain/models/Availability'
import { recruitmentSessionsApi } from '@/infrastructure/services/recruitmentSessionsApi'
import HttpClient from '@/infrastructure/http/HttpClient'
import { toast } from 'sonner'
import {
  renderTemplateBadges,
  KNOWN_TEMPLATE_VARIABLES,
  createBadgeElement,
  textToDom,
  domToText,
  interpolateVariables,
  renderFilledPreview,
  formatMissingVariablesError,
  extractApiErrorMessage,
} from '@/presentation/features/email-templates/utils/renderTemplateBadges'

// ── Types & Constants ────────────────────────────────────────────────────────

const QUICK_VARIABLES = [
  { key: 'candidate_name', label: 'Tên ứng viên' },
  { key: 'interview_schedule', label: 'Thời gian PV' },
  { key: 'company_name', label: 'Tên công ty' },
  { key: 'position', label: 'Vị trí' },
  { key: 'interview_mode', label: 'Hình thức PV' },
  { key: 'interview_location', label: 'Địa điểm / Link' },
  { key: 'company_signature', label: 'Chữ ký công ty' },
]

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
  initialTab?: 'schedule' | 'email'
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
  initialTab = 'schedule',
  onClose,
  onSuccess,
}) => {
  const {
    availabilityRepository,
    cvRepository,
    emailTemplateRepository,
    interviewInvitationRepository,
  } = useRepository()

  const [activeTab, setActiveTab] = useState<'schedule' | 'email'>('schedule')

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

  // Email State (Tab 2: Soạn thư mời)
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('')
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [isSendingEmail, setIsSendingEmail] = useState(false)
  const [emailViewMode, setEmailViewMode] = useState<'edit' | 'preview'>('edit')
  const editorRef = useRef<HTMLDivElement>(null)
  const [backendVariables, setBackendVariables] = useState<Record<string, string>>({})

  // 7 Days of the currently viewed week
  const weekDays = useMemo(() => getWeekDays(currentWeekRef), [currentWeekRef])

  // Sync initial state when modal opens
  useEffect(() => {
    if (!isOpen || !cv) return

    setActiveTab(initialTab)
    setRecipient(cv.candidate?.email || '')

    // Load active email templates
    setLoadingTemplates(true)
    emailTemplateRepository
      .list({ page: 1, page_size: 50, include_inactive: false })
      .then((res) => {
        const list = res.items || []
        setTemplates(list)
        const def = list.find((t) => t.is_default) || list[0]
        if (def) setSelectedTemplateId(def.id)
      })
      .catch(() => {})
      .finally(() => setLoadingTemplates(false))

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
  }, [isOpen, cv, initialTab, emailTemplateRepository])

  // Fetch resolved variables from backend preview API (company profile, HR details)
  useEffect(() => {
    if (!isOpen || !cv) return
    let active = true

    interviewInvitationRepository
      .getPreview(cv.id, selectedTemplateId || undefined)
      .then((prev) => {
        if (!active || !prev) return
        const vars: Record<string, string> = {}
        if (prev.variables) {
          Object.entries(prev.variables).forEach(([k, v]) => {
            if (v) vars[k] = v
          })
        }
        setBackendVariables(vars)
        if (prev.recipient && !recipient) {
          setRecipient(prev.recipient)
        }
      })
      .catch(() => {
        // non-fatal fallback
      })

    return () => {
      active = false
    }
  }, [isOpen, cv, selectedTemplateId, interviewInvitationRepository])

  // Pre-filled dynamic variable values based on selected slot, candidate, session and company
  const resolvedVariables = useMemo<Record<string, string>>(() => {
    const candidateName = cv?.candidate?.full_name || cv?.title || 'Ứng viên'
    const candidateEmail = recipient || cv?.candidate?.email || 'ungvien@example.com'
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

    const defaults = {
      candidate_phone: candidatePhone,
      interview_mode: 'Trực tuyến qua Google Meet',
      interview_location: 'Link Google Meet: https://meet.google.com/abc-defg-hij',
      company_name: backendVariables.company_name || 'Công ty TNHH Smart Recruitment',
      company_address:
        backendVariables.company_address ||
        'Tầng 8, Tòa nhà Innovation, 123 Phố Duy Tân, Cầu Giấy, Hà Nội',
      company_phone: backendVariables.company_phone || '024 1234 5678',
      company_email: backendVariables.company_email || 'tuyendung@smartrecruitment.vn',
      company_website: backendVariables.company_website || 'https://smart-recruitment.vn',
      company_signature: backendVariables.company_signature || 'Ban Tuyển dụng & Nhân sự',
      hr_name: backendVariables.hr_name || session?.assigned_hr_name || 'Bộ phận Tuyển dụng',
      hr_email: backendVariables.hr_email || '',
      hr_phone: backendVariables.hr_phone || '',
    }

    return {
      ...defaults,
      ...backendVariables,
      candidate_name: candidateName,
      candidate_email: candidateEmail,
      position: positionTitle,
      interview_schedule: formattedSchedule,
      interview_time: formattedSchedule,
    }
  }, [cv, recipient, session, selectedDate, selectedHour, backendVariables])

  // Populate subject & body based on chosen template
  useEffect(() => {
    if (!isOpen || !cv) return

    const chosen = templates.find((t) => t.id === selectedTemplateId)
    const rawSubject =
      chosen?.subject ||
      `Thư mời phỏng vấn — {{position}} | {{company_name}}`
    const rawBody =
      chosen?.body ||
      `Chào {{candidate_name}},\n\nCảm ơn bạn đã ứng tuyển vị trí {{position}} tại {{company_name}}. Chúng tôi trân trọng thông báo bạn đã vượt qua vòng hồ sơ và kính mời bạn tham dự phỏng vấn.\n\nThông tin lịch phỏng vấn đã trao đổi:\n{{interview_schedule}}\nHình thức: {{interview_mode}}\nĐịa điểm / Link họp: {{interview_location}}\n\nNếu cần hỗ trợ hoặc thay đổi lịch, vui lòng phản hồi email này.\n\nTrân trọng,\n{{company_signature}}`

    setSubject(rawSubject)
    setBody(rawBody)

    if (editorRef.current && activeTab === 'email') {
      textToDom(rawBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }, [isOpen, cv, selectedTemplateId, templates, activeTab])

  // Sync editor DOM when switching into edit mode
  useEffect(() => {
    if (activeTab === 'email' && emailViewMode === 'edit' && editorRef.current) {
      textToDom(body, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
  }, [activeTab, emailViewMode])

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
      onSuccess(cv.id, isoString, noteToSave || undefined)
      // Chuyển trực tiếp sang tab Soạn thư mời
      setActiveTab('email')
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể đặt lịch phỏng vấn.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Send invitation email (Tab 2)
  const handleSendEmail = async () => {
    if (!cv) return
    const trimmedRecipient = recipient.trim()
    const finalSubject = interpolateVariables(subject, resolvedVariables).trim()
    const finalBody = interpolateVariables(body, resolvedVariables).trim()

    if (!trimmedRecipient) {
      toast.error('Vui lòng nhập địa chỉ email người nhận.')
      return
    }
    if (!finalSubject) {
      toast.error('Vui lòng nhập tiêu đề email.')
      return
    }
    if (!finalBody) {
      toast.error('Vui lòng nhập nội dung email.')
      return
    }

    const missingVarError = formatMissingVariablesError(finalSubject, finalBody)
    if (missingVarError) {
      toast.error(missingVarError)
      return
    }

    const idempotencyKey =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0
            const v = c === 'x' ? r : (r & 0x3) | 0x8
            return v.toString(16)
          })

    setIsSendingEmail(true)
    try {
      await interviewInvitationRepository.send(cv.id, {
        idempotency_key: idempotencyKey,
        recipient: trimmedRecipient,
        subject: finalSubject,
        body: finalBody,
      })
      toast.success('Đã gửi thư mời phỏng vấn tới ứng viên thành công!')
      onClose()
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể gửi thư mời phỏng vấn.'),
      )
    } finally {
      setIsSendingEmail(false)
    }
  }

  // Quick action helpers for template editor
  const handleQuickFillGoogleMeet = () => {
    let nextBody = body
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
    setBody(nextBody)
    if (editorRef.current) {
      textToDom(nextBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
    toast.success('Đã chèn thông tin Google Meet vào nội dung!')
  }

  const handleQuickFillOffice = () => {
    let nextBody = body
    if (nextBody.includes('{{interview_mode}}')) {
      nextBody = nextBody.replace(
        /\{\{\s*interview_mode\s*\}\}/g,
        'Phỏng vấn trực tiếp tại văn phòng',
      )
    }
    if (nextBody.includes('{{interview_location}}')) {
      nextBody = nextBody.replace(
        /\{\{\s*interview_location\s*\}\}/g,
        'Tầng 8, Tòa nhà Innovation, 123 Phố Duy Tân, Cầu Giấy, Hà Nội',
      )
    }
    if (!nextBody.includes('Tầng 8, Tòa nhà Innovation')) {
      nextBody +=
        '\nHình thức: Phỏng vấn trực tiếp tại văn phòng\nĐịa điểm: Tầng 8, Tòa nhà Innovation, 123 Phố Duy Tân, Cầu Giấy, Hà Nội'
    }
    setBody(nextBody)
    if (editorRef.current) {
      textToDom(nextBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
    toast.success('Đã chèn địa chỉ văn phòng vào nội dung!')
  }

  const handleFillAllData = () => {
    const filledSubject = interpolateVariables(subject, resolvedVariables)
    const filledBody = interpolateVariables(body, resolvedVariables)
    setSubject(filledSubject)
    setBody(filledBody)
    if (editorRef.current) {
      textToDom(filledBody, KNOWN_TEMPLATE_VARIABLES, editorRef.current)
    }
    toast.success('Đã điền dữ liệu thực tế vào tất cả biến!')
  }

  const handleInsertVariable = (variableKey: string, label: string) => {
    const editor = editorRef.current
    if (!editor) {
      setBody((prev) => prev + `{{${variableKey}}}`)
      return
    }

    const badge = createBadgeElement(variableKey, label)
    const space = document.createTextNode(' ')

    editor.focus()
    const sel = window.getSelection()
    if (
      sel &&
      sel.rangeCount > 0 &&
      editor.contains(sel.getRangeAt(0).startContainer)
    ) {
      const range = sel.getRangeAt(0)
      range.deleteContents()
      range.insertNode(badge)
      range.setStartAfter(badge)
      range.insertNode(space)
      range.setStartAfter(space)
      range.collapse(true)
      sel.removeAllRanges()
      sel.addRange(range)
    } else {
      editor.appendChild(badge)
      editor.appendChild(space)
    }
    setBody(domToText(editor))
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
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Nhấp vào ô khung giờ trên bảng 7 ngày bên dưới để chọn lịch
              phỏng vấn phù hợp.
            </p>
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
        </div>

        {/* ── Main Layout: Calendar Table (Left/Center) + Booking Panel (Right) ── */}
        {activeTab === 'schedule' && (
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
        )}

        {/* ── Tab 2: Soạn thư mời phỏng vấn ── */}
        {activeTab === 'email' && (
          <div className="flex flex-1 flex-col min-h-0 overflow-hidden bg-white dark:bg-[#0B0F17]">
            <div className="flex-1 overflow-y-auto p-6 space-y-5 min-h-0">
            {/* 1. Thông báo lịch hẹn đã chọn */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    Lịch phỏng vấn đã chọn:
                  </p>
                  <h4 className="mt-0.5 text-base font-bold text-emerald-950 dark:text-emerald-100">
                    {selectedHour} —{' '}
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
                      : 'Chưa chọn'}
                  </h4>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
                    Ứng viên:{' '}
                    <strong>{cv.candidate?.full_name || 'Ứng viên'}</strong> (
                    {recipient || 'Chưa có email'})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-700 dark:bg-slate-800 dark:text-emerald-300 transition cursor-pointer"
                >
                  ← Đổi lại lịch
                </button>
              </div>
            </div>

            {/* 2. Chọn mẫu thư mời */}
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-slate-300 mb-1.5">
                Chọn mẫu thư mời:
              </label>
              <select
                aria-label="Chọn mẫu thư mời"
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                disabled={loadingTemplates}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} {tpl.is_default ? '★ (Mặc định)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Người nhận & Tiêu đề */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-slate-300 mb-1.5">
                  Email người nhận:
                </label>
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="candidate@example.com"
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-slate-300 mb-1.5">
                  Tiêu đề email:
                </label>
                {emailViewMode === 'edit' ? (
                  <div key="subject-edit">
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Thư mời phỏng vấn..."
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 font-mono"
                    />
                    {/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/.test(subject) && (
                      <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-stone-500 dark:text-slate-400">
                        <span className="font-medium text-stone-400">Thẻ biến:</span>
                        {renderTemplateBadges(subject)}
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    key="subject-preview"
                    className="w-full rounded-xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/30 px-3 py-2.5 text-xs font-bold text-emerald-950 dark:text-emerald-100"
                  >
                    {interpolateVariables(subject, resolvedVariables)}
                  </div>
                )}
              </div>
            </div>

            {/* 4. Nội dung email & Chế độ xem trước */}
            <div className="flex flex-col space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <label className="text-xs font-bold text-stone-700 dark:text-slate-300">
                    Nội dung thư mời:
                  </label>
                  {/* View Mode Toggle: Soạn thảo (Thẻ biến) vs Xem trước (Điền dữ liệu) */}
                  <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setEmailViewMode('edit')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                        emailViewMode === 'edit'
                          ? 'bg-white text-emerald-800 shadow-2xs dark:bg-slate-900 dark:text-emerald-300'
                          : 'text-stone-500 hover:text-stone-700 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      Soạn thảo (Thẻ biến)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailViewMode('preview')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                        emailViewMode === 'preview'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-stone-500 hover:text-stone-700 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      <span>Xem trước (Điền dữ liệu)</span>
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                    </button>
                  </div>
                </div>

                {emailViewMode === 'edit' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleQuickFillGoogleMeet}
                      className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                    >
                      + Chèn Google Meet
                    </button>
                    <span className="text-stone-300 dark:text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={handleQuickFillOffice}
                      className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                    >
                      + Chèn địa chỉ VP
                    </button>
                    <span className="text-stone-300 dark:text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={handleFillAllData}
                      className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                      title="Thay thế toàn bộ biến bằng dữ liệu thật vào khung soạn thảo"
                    >
                      + Điền sẵn dữ liệu
                    </button>
                  </div>
                )}
              </div>

              {/* Mode 1: Soạn thảo với Badge trực tiếp */}
              {emailViewMode === 'edit' ? (
                <div key="email-edit-mode" className="flex flex-col space-y-2">
                  <div
                    key="email-editor"
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={() => {
                      if (editorRef.current) {
                        setBody(domToText(editorRef.current))
                      }
                    }}
                    className="w-full min-h-[220px] max-h-[380px] rounded-xl border border-stone-200 bg-white p-3.5 text-xs leading-relaxed text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 overflow-y-auto whitespace-pre-wrap font-sans"
                  />
                  {/* Quick Variable Insert Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1">
                    <span className="text-[11px] font-medium text-stone-400">
                      Chèn nhanh biến:
                    </span>
                    {QUICK_VARIABLES.map((v) => (
                      <button
                        key={v.key}
                        type="button"
                        onClick={() => handleInsertVariable(v.key, v.label)}
                        className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 hover:bg-emerald-50 text-stone-600 hover:text-emerald-700 border border-stone-200 hover:border-emerald-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 transition cursor-pointer"
                      >
                        + {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                /* Mode 2: Xem trước thư mời đã điền đầy đủ dữ liệu */
                <div
                  key="email-preview-mode"
                  className="flex flex-col rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50/60 dark:bg-slate-900/50 p-4 space-y-3"
                >
                  {/* Simulated Email Metadata */}
                  <div className="rounded-xl border border-stone-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 p-3.5 space-y-2 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-stone-600 dark:text-slate-300">
                        <span className="font-bold text-stone-700 dark:text-slate-200">
                          Người gửi:
                        </span>
                        <span className="font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
                          {resolvedVariables.company_name} &lt;
                          {resolvedVariables.company_email ||
                            'recruitment@smart-recruitment.vn'}
                          &gt;
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                        <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          Xem trước email thực tế
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-slate-300">
                      <span className="font-bold text-stone-700 dark:text-slate-200">
                        Người nhận:
                      </span>
                      <span className="font-mono text-stone-800 dark:text-slate-100 font-semibold">
                        {resolvedVariables.candidate_name} &lt;
                        {recipient || 'Chưa có email'}&gt;
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2 text-xs border-t border-stone-100 dark:border-slate-700/60 pt-2">
                      <span className="font-bold text-stone-700 dark:text-slate-200 shrink-0">
                        Tiêu đề:
                      </span>
                      <span className="font-bold text-stone-900 dark:text-white">
                        {interpolateVariables(subject, resolvedVariables)}
                      </span>
                    </div>
                  </div>

                  {/* Simulated Email Body with Filled Variables */}
                  <div className="min-h-[200px] max-h-[360px] rounded-xl border border-stone-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-4 shadow-2xs overflow-y-auto">
                    <div className="text-xs leading-relaxed text-stone-800 dark:text-slate-100 whitespace-pre-wrap font-sans">
                      {renderFilledPreview(body, resolvedVariables)}
                    </div>
                  </div>

                  {/* Quick Guide in Preview */}
                  <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400 pt-1">
                    <span>
                      * Các phần nền xanh nhạt là dữ liệu đã được tự động điền sẵn
                      từ hồ sơ và lịch phỏng vấn.
                    </span>
                    <button
                      type="button"
                      onClick={() => setEmailViewMode('edit')}
                      className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline cursor-pointer"
                    >
                      Chỉnh sửa lại nội dung →
                    </button>
                  </div>
                </div>
              )}
            </div>
            </div>

            {/* 5. Footer Buttons */}
            <div className="shrink-0 flex items-center justify-between border-t border-stone-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-[#0B0F17]">
              <button
                type="button"
                onClick={() => setActiveTab('schedule')}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                ← Quay lại chọn lịch
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Để sau
                </button>
                <button
                  type="button"
                  disabled={isSendingEmail}
                  onClick={handleSendEmail}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-500 active:scale-95 transition cursor-pointer disabled:opacity-50"
                >
                  {isSendingEmail ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Đang gửi thư mời...
                    </>
                  ) : (
                    <>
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
                          d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                        />
                      </svg>
                      Gửi thư mời phỏng vấn
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
export default WeeklyScheduleCalendarModal

