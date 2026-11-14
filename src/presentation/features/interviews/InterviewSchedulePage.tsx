import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useRepository } from '@/di/RepositoriesProvider'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import {
  type CVDetail,
  type CvStatus,
} from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { WeeklyScheduleCalendarModal } from './components/WeeklyScheduleCalendarModal'
import { toast } from 'sonner'
import '@/presentation/features/recruitment-sessions/sessions.css'

// ── Types & Helpers ──────────────────────────────────────────────────────────

type StatusTab =
  | 'ALL'
  | 'UNSCHEDULED'
  | 'SCHEDULED'
  | 'INTERVIEW_PASSED'
  | 'INTERVIEW_FAILED'

function getInitials(name?: string | null): string {
  if (!name || !name.trim()) return 'UV'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatScheduleFull(isoDate: string): string {
  const d = new Date(isoDate)
  if (Number.isNaN(d.getTime())) return 'Thời gian không hợp lệ'
  const days = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ]
  const dayName = days[d.getDay()]
  const timeStr = d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const dateStr = d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  return `${timeStr} - ${dayName}, ${dateStr}`
}

function getScheduleRelative(isoDate: string): {
  label: string
  tone: 'today' | 'tomorrow' | 'upcoming' | 'past'
} {
  const target = new Date(isoDate)
  const now = new Date()
  const diffMs = target.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  const isToday =
    target.getDate() === now.getDate() &&
    target.getMonth() === now.getMonth() &&
    target.getFullYear() === now.getFullYear()

  if (isToday) return { label: 'Hôm nay', tone: 'today' }

  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  const isTomorrow =
    target.getDate() === tomorrow.getDate() &&
    target.getMonth() === tomorrow.getMonth() &&
    target.getFullYear() === tomorrow.getFullYear()

  if (isTomorrow) return { label: 'Ngày mai', tone: 'tomorrow' }

  if (diffMs < 0) return { label: 'Đã diễn ra', tone: 'past' }
  if (diffDays <= 7) return { label: `${diffDays} ngày tới`, tone: 'upcoming' }
  return { label: target.toLocaleDateString('vi-VN'), tone: 'upcoming' }
}

// ── Main Page Component ──────────────────────────────────────────────────────

export default function InterviewSchedulePage() {
  const { recruitmentSessionRepository, cvRepository } = useRepository()

  // State
  const [sessions, setSessions] = useState<RecruitmentSession[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<StatusTab>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [cvs, setCvs] = useState<CVDetail[]>([])

  // Action modals
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [schedulingCv, setSchedulingCv] = useState<CVDetail | null>(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null)
  const [downloadingCvId, setDownloadingCvId] = useState<string | null>(null)

  // Fast map of session id -> session
  const sessionMap = useMemo(() => {
    const map = new Map<string, RecruitmentSession>()
    for (const s of sessions) {
      map.set(s.id, s)
    }
    return map
  }, [sessions])

  // Fetch data
  const fetchData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      try {
        // 1. Fetch recruitment sessions
        const sessRes = await recruitmentSessionRepository.list(
          { page: 1, page_size: 100 },
          signal,
        )
        if (signal?.aborted) return
        const sessionList = sessRes.items || []
        setSessions(sessionList)

        // Target session IDs to load candidates from
        const targetSessionIds =
          selectedSessionId !== 'ALL'
            ? [selectedSessionId]
            : sessionList.map((s) => s.id)

        if (targetSessionIds.length === 0) {
          setCvs([])
          return
        }

        const client = HttpClient.getAxiosInstance()
        const allLoadedCvs: CVDetail[] = []
        const passedCvIds = new Set<string>()

        await Promise.all(
          targetSessionIds.map(async (sessionId) => {
            try {
              const [cvsRes, metaRes] = await Promise.all([
                client.post<{
                  success: boolean
                  data: CVDetail[]
                }>(
                  Endpoints.CV.FILTER,
                  {
                    recruitment_session_id: sessionId,
                    page: 1,
                    page_size: 100,
                    expand: 'full',
                    sort: { field: 'created_at', order: 'desc' },
                  },
                  { signal },
                ),
                recruitmentSessionRepository
                  .listCvs(sessionId, {}, signal)
                  .catch(() => null),
              ])

              const list = cvsRes.data?.data || []
              for (const c of list) {
                if (!c.recruitment_session_id) {
                  c.recruitment_session_id = sessionId
                }
                allLoadedCvs.push(c)
              }

              if (metaRes?.items) {
                for (const it of metaRes.items) {
                  if (it.screening_result === 'PASSED' && it.cv_id) {
                    passedCvIds.add(it.cv_id)
                  }
                }
              }
            } catch {
              // Ignore per-session failure
            }
          }),
        )

        // Candidates eligible for interview stage
        const approved = allLoadedCvs.filter((c) => {
          if (
            c.status === 'cv_passed' ||
            c.status === 'interview_passed' ||
            c.status === 'interview_failed' ||
            Boolean(c.interview_schedule) ||
            passedCvIds.has(c.id)
          ) {
            return true
          }
          return false
        })

        setCvs(approved)
      } catch (err: any) {
        if (signal?.aborted) return
        const msg =
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.error?.message ||
          err?.message ||
          'Không thể tải danh sách lịch phỏng vấn.'
        toast.error(msg)
      } finally {
        if (!signal?.aborted) {
          setLoading(false)
        }
      }
    },
    [selectedSessionId, recruitmentSessionRepository],
  )

  useEffect(() => {
    const controller = new AbortController()
    fetchData(controller.signal)
    return () => controller.abort()
  }, [fetchData])

  // Handlers
  const handleRefresh = () => {
    toast.info('Đang làm mới danh sách phỏng vấn...')
    fetchData()
  }

  const handleScheduleSuccess = (
    cvId: string,
    isoString: string | null,
    note?: string,
  ) => {
    setCvs((prev) =>
      prev.map((item) =>
        item.id === cvId
          ? {
              ...item,
              interview_schedule: isoString,
              note: note !== undefined ? note : item.note,
            }
          : item,
      ),
    )
    setSchedulingCv(null)
  }

  const handleUpdateStatus = async (cvId: string, status: CvStatus) => {
    setIsUpdatingStatus(cvId)
    try {
      await cvRepository.updateCvStatus(cvId, status)
      setCvs((prev) =>
        prev.map((item) => (item.id === cvId ? { ...item, status } : item)),
      )
      if (status === 'interview_passed') {
        toast.success('Đã đánh dấu ứng viên ĐẠT vòng phỏng vấn!')
      } else if (status === 'interview_failed') {
        toast.info('Đã đánh dấu ứng viên KHÔNG ĐẠT phỏng vấn.')
      } else {
        toast.success('Đã hoàn tác trạng thái hồ sơ về "Đạt vòng CV".')
      }
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể cập nhật trạng thái.')
    } finally {
      setIsUpdatingStatus(null)
    }
  }

  const handleDownloadCv = async (cv: CVDetail) => {
    setDownloadingCvId(cv.id)
    try {
      const blob = await cvRepository.downloadCvFile(cv.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const safeName = (cv.candidate?.full_name || 'ung-vien')
        .replace(/[^\p{L}\p{N}\-_.]/gu, '_')
        .slice(0, 60)
      a.download = `CV-${safeName}.pdf`
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(
        `Đã tải tệp CV của "${cv.candidate?.full_name || 'Ứng viên'}"!`,
      )
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể tải tệp CV.')
    } finally {
      setDownloadingCvId(null)
    }
  }

  // Filtered list
  const filteredCvs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return cvs.filter((cv) => {
      // Search by candidate name, contact, position, and session
      if (q) {
        const name = (cv.candidate?.full_name || '').toLowerCase()
        const email = (cv.candidate?.email || '').toLowerCase()
        const phone = (cv.candidate?.phone_number || '').toLowerCase()
        const title = (cv.title || '').toLowerCase()
        const session = cv.recruitment_session_id
          ? sessionMap.get(cv.recruitment_session_id)
          : null
        const sessionRole = (session?.jd_role || '').toLowerCase()
        const sessionCode = (session?.intake_code || '').toLowerCase()
        if (
          !name.includes(q) &&
          !email.includes(q) &&
          !phone.includes(q) &&
          !title.includes(q) &&
          !sessionRole.includes(q) &&
          !sessionCode.includes(q)
        ) {
          return false
        }
      }

      // Status Tab
      if (statusFilter === 'UNSCHEDULED') {
        return !cv.interview_schedule && cv.status === 'cv_passed'
      }
      if (statusFilter === 'SCHEDULED') {
        return Boolean(cv.interview_schedule) && cv.status === 'cv_passed'
      }
      if (statusFilter === 'INTERVIEW_PASSED') {
        return cv.status === 'interview_passed'
      }
      if (statusFilter === 'INTERVIEW_FAILED') {
        return cv.status === 'interview_failed'
      }

      return true
    })
  }, [cvs, searchTerm, statusFilter])

  // Metrics
  const metrics = useMemo(() => {
    let unscheduled = 0
    let scheduled = 0
    let passed = 0
    let failed = 0

    for (const c of cvs) {
      if (c.status === 'interview_passed') passed++
      else if (c.status === 'interview_failed') failed++
      else if (c.interview_schedule) scheduled++
      else unscheduled++
    }

    return {
      total: cvs.length,
      unscheduled,
      scheduled,
      passed,
      failed,
    }
  }, [cvs])

  return (
    <div className="rs-page">
      {/* ── Heading ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <p className="rs-eyebrow">SMART RECRUITMENT / LỊCH PHỎNG VẤN</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Quản lý lịch phỏng vấn
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
            Theo dõi, sắp xếp lịch hẹn và ghi nhận kết quả phỏng vấn các ứng
            viên đã được duyệt từ vòng hồ sơ.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            className="rs-btn rs-btn-secondary"
            title="Tải lại danh sách"
          >
            <svg
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            <span>Làm mới</span>
          </button>

          <Link
            to="/recruitment-sessions"
            className="rs-btn rs-btn-primary"
            style={{ fontSize: '12px', padding: '8px 14px' }}
          >
            <span>Duyệt CV theo phiên</span>
            <span className="text-sm">→</span>
          </Link>
        </div>
      </div>

      {/* ── Metrics Cards ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 mb-6">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide dark:text-slate-400">
            Tổng ứng viên duyệt
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {metrics.total}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs dark:border-amber-900/40 dark:bg-amber-950/20">
          <p className="text-[11px] font-semibold text-amber-700 uppercase tracking-wide dark:text-amber-400">
            Chưa xếp lịch
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-800 dark:text-amber-300">
            {metrics.unscheduled}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 shadow-xs dark:border-sky-900/40 dark:bg-sky-950/20">
          <p className="text-[11px] font-semibold text-sky-700 uppercase tracking-wide dark:text-sky-400">
            Đã lên lịch PV
          </p>
          <p className="mt-1.5 text-2xl font-bold text-sky-800 dark:text-sky-300">
            {metrics.scheduled}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs dark:border-emerald-900/40 dark:bg-emerald-950/20">
          <p className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide dark:text-emerald-400">
            Đạt phỏng vấn
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-800 dark:text-emerald-300">
            {metrics.passed}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs dark:border-rose-900/40 dark:bg-rose-950/20">
          <p className="text-[11px] font-semibold text-rose-700 uppercase tracking-wide dark:text-rose-400">
            Không đạt
          </p>
          <p className="mt-1.5 text-2xl font-bold text-rose-800 dark:text-rose-300">
            {metrics.failed}
          </p>
        </div>
      </div>

      {/* ── Filter Controls Bar ── */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs mb-6 space-y-3 dark:border-[#222E42] dark:bg-[#131926]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Session Selector */}
          <div className="flex items-center gap-2 min-w-[260px] flex-1 max-w-md">
            <span className="text-xs font-semibold text-stone-600 dark:text-slate-300 shrink-0">
              Phiên:
            </span>
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="ALL">
                Tất cả phiên tuyển dụng ({sessions.length})
              </option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  #{s.intake_code || s.jd_role} - {s.jd_role || 'Vị trí'} (
                  {s.status === 'OPEN' ? 'Mở' : 'Đóng'})
                </option>
              ))}
            </select>
          </div>

          {/* Search Box */}
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên, email, SĐT, vị trí..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 dark:text-slate-500">
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600 dark:hover:text-slate-200"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              statusFilter === 'ALL'
                ? 'bg-stone-900 text-white dark:bg-emerald-600'
                : 'text-stone-600 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            Tất cả ({metrics.total})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('UNSCHEDULED')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              statusFilter === 'UNSCHEDULED'
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            Chưa xếp lịch ({metrics.unscheduled})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('SCHEDULED')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              statusFilter === 'SCHEDULED'
                ? 'bg-sky-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            Đã lên lịch ({metrics.scheduled})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('INTERVIEW_PASSED')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              statusFilter === 'INTERVIEW_PASSED'
                ? 'bg-emerald-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            Đạt phỏng vấn ({metrics.passed})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('INTERVIEW_FAILED')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              statusFilter === 'INTERVIEW_FAILED'
                ? 'bg-rose-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            Không đạt ({metrics.failed})
          </button>
        </div>
      </div>

      {/* ── Candidates Table / Content ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <p className="mt-3 text-xs font-medium text-stone-500 dark:text-slate-400">
            Đang tải danh sách lịch phỏng vấn...
          </p>
        </div>
      ) : filteredCvs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-2xl dark:bg-slate-800">
            📅
          </div>
          <h3 className="mt-4 text-base font-bold text-stone-800 dark:text-white">
            {cvs.length === 0
              ? 'Chưa có ứng viên nào được duyệt vào vòng phỏng vấn'
              : 'Không tìm thấy ứng viên phù hợp với bộ lọc'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-stone-500 dark:text-slate-400">
            {cvs.length === 0
              ? 'Hãy mở mục "Quản lý phiên tuyển dụng" để tiến hành sàng lọc và duyệt hồ sơ ứng viên vào danh sách phỏng vấn.'
              : 'Thử xóa từ khóa tìm kiếm hoặc chuyển sang tab trạng thái khác.'}
          </p>
          {cvs.length === 0 ? (
            <Link
              to="/recruitment-sessions"
              className="rs-btn rs-btn-primary mt-5"
              style={{ fontSize: '12px', padding: '8px 16px' }}
            >
              Tới Quản lý phiên tuyển dụng
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('')
                setStatusFilter('ALL')
              }}
              className="rs-btn rs-btn-secondary mt-4"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/70 text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
                  <th className="py-3 px-4">Ứng viên</th>
                  <th className="py-3 px-4">Vị trí & Phiên tuyển dụng</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Thời gian phỏng vấn</th>
                  <th className="py-3 px-4">Ghi chú</th>
                  <th className="py-3 px-4 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {filteredCvs.map((cv) => {
                  const candidate = cv.candidate
                  const session = cv.recruitment_session_id
                    ? sessionMap.get(cv.recruitment_session_id)
                    : null
                  const sessionLabel = session
                    ? `#${session.intake_code || session.jd_role || 'Phiên'}`
                    : null

                  const isPassed = cv.status === 'interview_passed'
                  const isFailed = cv.status === 'interview_failed'
                  const hasSchedule = Boolean(cv.interview_schedule)

                  const rel = cv.interview_schedule
                    ? getScheduleRelative(cv.interview_schedule)
                    : null

                  return (
                    <tr
                      key={cv.id}
                      className="transition-colors hover:bg-stone-50/80 dark:hover:bg-slate-800/30"
                    >
                      {/* 1. Candidate Info */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-stone-800 to-stone-950 text-xs font-bold text-white shadow-xs dark:ring-1 dark:ring-slate-700">
                            {getInitials(candidate?.full_name)}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setSelectedCv(cv)}
                              className="font-bold text-stone-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400 text-left truncate block cursor-pointer"
                              title="Xem chi tiết hồ sơ CV"
                            >
                              {candidate?.full_name || 'Ứng viên'}
                            </button>
                            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 dark:text-slate-400">
                              {candidate?.email && <span>{candidate.email}</span>}
                              {candidate?.phone_number && (
                                <span>• {candidate.phone_number}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Position & Session */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <p className="font-semibold text-stone-800 dark:text-slate-200">
                            {cv.title || 'Vị trí chưa cập nhật'}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {sessionLabel && (
                              <span
                                className="inline-flex items-center rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                title={session?.jd_role || undefined}
                              >
                                {sessionLabel}
                              </span>
                            )}
                            {cv.cv_level && (
                              <span className="inline-flex items-center rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300">
                                {cv.cv_level.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 3. Status Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isPassed ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            ✓ Đạt phỏng vấn
                          </span>
                        ) : isFailed ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            ✕ Không đạt
                          </span>
                        ) : hasSchedule ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                            Đã lên lịch PV
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                            Chưa xếp lịch
                          </span>
                        )}
                      </td>

                      {/* 4. Scheduled Time */}
                      <td className="py-3.5 px-4">
                        {cv.interview_schedule ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 font-bold text-stone-900 dark:text-white">
                              <span>📅</span>
                              <span>
                                {formatScheduleFull(cv.interview_schedule)}
                              </span>
                            </div>
                            {rel && (
                              <span
                                className={`inline-block text-[10px] font-bold uppercase tracking-wider rounded-md px-1.5 py-0.5 ${
                                  rel.tone === 'today'
                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                    : rel.tone === 'tomorrow'
                                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                      : rel.tone === 'past'
                                        ? 'bg-stone-100 text-stone-500 dark:bg-slate-800 dark:text-slate-400'
                                        : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                                }`}
                              >
                                {rel.label}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] italic text-stone-400 dark:text-slate-500">
                            Chưa có lịch hẹn
                          </span>
                        )}
                      </td>

                      {/* 5. Internal Note */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        {cv.note ? (
                          <p
                            className="truncate text-[11px] text-stone-600 dark:text-slate-300"
                            title={cv.note}
                          >
                            📝 {cv.note}
                          </p>
                        ) : (
                          <span className="text-[11px] text-stone-400 dark:text-slate-500 italic">
                            —
                          </span>
                        )}
                      </td>

                      {/* 6. Quick Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Schedule Button */}
                          <button
                            type="button"
                            onClick={() => setSchedulingCv(cv)}
                            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 shadow-xs hover:border-emerald-600 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-400 transition cursor-pointer"
                            title="Đặt hoặc đổi lịch phỏng vấn"
                          >
                            <span>📅</span>
                            <span>
                              {cv.interview_schedule ? 'Đổi lịch' : 'Đặt lịch'}
                            </span>
                          </button>

                          {/* Fast Evaluation: Pass / Fail Buttons */}
                          {!isPassed && !isFailed ? (
                            <>
                              <button
                                type="button"
                                disabled={isUpdatingStatus === cv.id}
                                onClick={() =>
                                  handleUpdateStatus(cv.id, 'interview_passed')
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/40 transition cursor-pointer disabled:opacity-50"
                                title="Đánh dấu ứng viên đạt phỏng vấn"
                              >
                                ✓ Đạt PV
                              </button>
                              <button
                                type="button"
                                disabled={isUpdatingStatus === cv.id}
                                onClick={() =>
                                  handleUpdateStatus(cv.id, 'interview_failed')
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/40 transition cursor-pointer disabled:opacity-50"
                                title="Đánh dấu ứng viên không đạt phỏng vấn"
                              >
                                ✕ Trượt PV
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={isUpdatingStatus === cv.id}
                              onClick={() =>
                                handleUpdateStatus(cv.id, 'cv_passed')
                              }
                              className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
                              title="Hoàn tác kết quả về chờ phỏng vấn"
                            >
                              ↩ Đặt lại
                            </button>
                          )}

                          {/* View CV Details */}
                          <button
                            type="button"
                            onClick={() => setSelectedCv(cv)}
                            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 shadow-xs hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                            title="Xem chi tiết hồ sơ CV"
                          >
                            👁 Xem CV
                          </button>

                          {/* Quick Download CV */}
                          <button
                            type="button"
                            disabled={downloadingCvId === cv.id}
                            onClick={() => handleDownloadCv(cv)}
                            className="inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white p-1.5 text-stone-600 shadow-xs hover:bg-stone-50 hover:text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
                            title="Tải tệp CV về máy"
                          >
                            <svg
                              className="w-3.5 h-3.5"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Weekly Schedule Calendar Modal (7 days/grid matching screenshot) ── */}
      <WeeklyScheduleCalendarModal
        cv={schedulingCv}
        session={
          schedulingCv?.recruitment_session_id
            ? sessionMap.get(schedulingCv.recruitment_session_id) || null
            : null
        }
        otherBookedCvs={cvs}
        isOpen={Boolean(schedulingCv)}
        onClose={() => setSchedulingCv(null)}
        onSuccess={handleScheduleSuccess}
      />

      {/* ── CV Full Detail Modal ── */}
      <CVDetailModal
        cv={selectedCv}
        isOpen={Boolean(selectedCv)}
        onClose={() => setSelectedCv(null)}
        onUpdateCv={(updated) => {
          setSelectedCv(updated)
          setCvs((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          )
        }}
      />
    </div>
  )
}
