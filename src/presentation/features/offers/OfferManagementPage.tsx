import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useRepository } from '@/di/RepositoriesProvider'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { DataTablePagination } from '@/presentation/components/table'
import { ChangeCvStatusModal } from '@/presentation/components/modal/ChangeCvStatusModal'
import { SetOfferModal } from './components/SetOfferModal'
import { SendOfferEmailModal } from './components/SendOfferEmailModal'
import {
  parseOfferDetails,
  type OfferStatus,
  isCandidateInOfferPipeline,
} from './helpers'
import { toast } from 'sonner'
import '@/presentation/features/recruitment-sessions/sessions.css'

export default function OfferManagementPage() {
  const { recruitmentSessionRepository, cvRepository } = useRepository()

  // State
  const [sessions, setSessions] = useState<RecruitmentSession[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<OfferStatus>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [cvs, setCvs] = useState<CVDetail[]>([])

  // Action modals
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [settingOfferCv, setSettingOfferCv] = useState<CVDetail | null>(null)
  const [sendingEmailCv, setSendingEmailCv] = useState<CVDetail | null>(null)
  const [statusModalCv, setStatusModalCv] = useState<CVDetail | null>(null)

  // Pagination
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Session map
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
        const client = HttpClient.getAxiosInstance()

        // 1. Load recruitment sessions list
        const sessRes = await recruitmentSessionRepository
          .list({ page: 1, page_size: 100 }, signal)
          .catch(() => ({ items: [], total: 0 }))
        if (signal?.aborted) return
        const sessionList = sessRes.items || []
        setSessions(sessionList)

        // Không tải dữ liệu ứng viên khi chưa chọn phiên tuyển dụng
        if (!selectedSessionId) {
          setCvs([])
          setLoading(false)
          return
        }

        // Target session IDs
        const targetSessionIds =
          selectedSessionId !== 'ALL'
            ? [selectedSessionId]
            : sessionList.map((s) => s.id)

        if (targetSessionIds.length === 0) {
          setCvs([])
          setLoading(false)
          return
        }

        const allLoadedCvs: CVDetail[] = []

        await Promise.all(
          targetSessionIds.map(async (sessionId) => {
            try {
              const cvsRes = await client.post<{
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
              )

              const list = cvsRes.data?.data || []
              for (const c of list) {
                if (!c.recruitment_session_id) {
                  c.recruitment_session_id = sessionId
                }
                allLoadedCvs.push(c)
              }
            } catch {
              // Ignore single session failure
            }
          }),
        )

        // Deduplicate CVs by id
        const uniqueCvsMap = new Map<string, CVDetail>()
        for (const c of allLoadedCvs) {
          if (!uniqueCvsMap.has(c.id)) {
            uniqueCvsMap.set(c.id, c)
          }
        }

        // Candidates in the offer pipeline: interview_passed or already has [OFFER] in note
        const offerCandidates = Array.from(uniqueCvsMap.values()).filter(
          (c) =>
            (c.status as string) !== 'archived' &&
            isCandidateInOfferPipeline(c),
        )

        setCvs(offerCandidates)
      } catch (err: any) {
        if (signal?.aborted) return
        const msg =
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Không thể tải danh sách ứng viên cho quy trình Offer.'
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

  const handleRefresh = () => {
    toast.info('Đang làm mới danh sách Offer & Tiếp nhận...')
    fetchData()
  }

  const handleUpdateStatus = async (cvId: string, status: CvStatus) => {
    await cvRepository.updateCvStatus(cvId, status)
    setCvs((prev) =>
      prev.map((item) => (item.id === cvId ? { ...item, status } : item)),
    )
    setSelectedCv((prev) =>
      prev && prev.id === cvId ? { ...prev, status } : prev,
    )
  }

  // Filtered list
  const filteredCvs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return cvs.filter((cv) => {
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

      if (statusFilter === 'ALL') return true
      const details = parseOfferDetails(cv.note)
      return details.status === statusFilter
    })
  }, [cvs, searchTerm, statusFilter, sessionMap])

  useEffect(() => {
    setPage(1)
  }, [searchTerm, statusFilter, selectedSessionId])

  const paginatedCvs = useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredCvs.slice(start, start + pageSize)
  }, [filteredCvs, page, pageSize])

  const metrics = useMemo(() => {
    let pending = 0
    let set = 0
    let sent = 0
    let accepted = 0
    let rejected = 0

    for (const c of cvs) {
      const details = parseOfferDetails(c.note)
      if (details.status === 'PENDING_OFFER') pending++
      else if (details.status === 'OFFER_SET') set++
      else if (details.status === 'OFFER_SENT') sent++
      else if (details.status === 'ACCEPTED') accepted++
      else if (details.status === 'REJECTED') rejected++
    }

    return {
      total: cvs.length,
      pending,
      set,
      sent,
      accepted,
      rejected,
    }
  }, [cvs])

  return (
    <div className="rs-page">
      {/* ── Filter Controls Bar ── */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs mb-6 dark:border-[#222E42] dark:bg-[#131926]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Session Selector */}
          <div className="flex items-center gap-2 min-w-[240px] flex-1 max-w-sm">
            <span className="text-xs font-semibold text-stone-600 dark:text-slate-300 shrink-0">
              Phiên:
            </span>
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              style={{ colorScheme: 'dark' }}
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:[color-scheme:dark] cursor-pointer"
            >
              <option value="" className="bg-white text-stone-500 dark:bg-[#131926] dark:text-slate-400">
                -- Chọn phiên tuyển dụng --
              </option>
              <option value="ALL" className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100">
                Tất cả phiên tuyển dụng ({sessions.length})
              </option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id} className="bg-white text-stone-900 dark:bg-[#131926] dark:text-slate-100">
                  #{s.intake_code || s.jd_role} - {s.jd_role || 'Vị trí'} (
                  {s.status === 'OPEN' ? 'Mở' : 'Đóng'})
                </option>
              ))}
            </select>
          </div>

          {/* Status Select Filter */}
          <div className="flex items-center gap-2 min-w-[200px] flex-1 max-w-xs">
            <span className="text-xs font-semibold text-stone-600 dark:text-slate-300 shrink-0">
              Trạng thái:
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as OfferStatus)}
              disabled={!selectedSessionId}
              style={{ colorScheme: 'dark' }}
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-xs transition hover:border-stone-300 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:[color-scheme:dark] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="ALL">Tất cả ({selectedSessionId ? metrics.total : 0})</option>
              <option value="PENDING_OFFER">
                Chờ thiết lập Offer ({selectedSessionId ? metrics.pending : 0})
              </option>
              <option value="OFFER_SET">
                Đã có Offer ({selectedSessionId ? metrics.set : 0})
              </option>
              <option value="OFFER_SENT">
                Đã gửi thư Offer ({selectedSessionId ? metrics.sent : 0})
              </option>
              <option value="ACCEPTED">
                Đã tiếp nhận ({selectedSessionId ? metrics.accepted : 0})
              </option>
              <option value="REJECTED">
                Từ chối ({selectedSessionId ? metrics.rejected : 0})
              </option>
            </select>
          </div>

          {/* Search Box */}
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              disabled={!selectedSessionId}
              placeholder="Tìm theo tên, email, SĐT, vị trí..."
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 dark:text-slate-500">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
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

          {/* Refresh Action */}
          <button
            type="button"
            onClick={handleRefresh}
            className="rs-btn rs-btn-secondary shrink-0"
            title="Tải lại danh sách"
          >
            <svg
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* ── Candidates Table / Content ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <p className="mt-3 text-xs font-medium text-stone-500 dark:text-slate-400">
            Đang tải danh sách ứng viên Offer & Tiếp nhận...
          </p>
        </div>
      ) : !selectedSessionId ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-2xl text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
            💼
          </div>
          <h3 className="mt-4 text-base font-bold text-stone-800 dark:text-white">
            Vui lòng chọn phiên tuyển dụng
          </h3>
          <p className="mt-1.5 max-w-md text-xs text-stone-500 dark:text-slate-400">
            Hãy chọn một phiên tuyển dụng từ danh sách ở trên để tải danh sách các ứng viên đạt phỏng vấn và quản lý quy trình gửi Offer nhận việc.
          </p>
        </div>
      ) : filteredCvs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white p-16 text-center shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-2xl dark:bg-slate-800">
            🎯
          </div>
          <h3 className="mt-4 text-base font-bold text-stone-800 dark:text-white">
            {cvs.length === 0
              ? 'Chưa có ứng viên nào đạt phỏng vấn ở phiên tuyển dụng này'
              : 'Không tìm thấy ứng viên phù hợp với bộ lọc'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-stone-500 dark:text-slate-400">
            {cvs.length === 0
              ? 'Sau khi ứng viên hoàn thành phỏng vấn và được chuyển trạng thái "Đạt phỏng vấn", ứng viên sẽ xuất hiện tại đây để HR thiết lập và gửi Offer.'
              : 'Thử xóa từ khóa tìm kiếm hoặc chuyển sang tab trạng thái khác.'}
          </p>
          {cvs.length === 0 ? (
            <Link
              to="/dashboard"
              search={{ section: 'interviews' }}
              className="rs-btn rs-btn-primary mt-5"
              style={{ fontSize: '12px', padding: '8px 16px' }}
            >
              Tới Quản lý lịch phỏng vấn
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
                  <th className="py-3 px-4">Trạng thái Offer</th>
                  <th className="py-3 px-4">Thông tin Offer</th>
                  <th className="py-3 px-4">Ghi chú</th>
                  <th className="py-3 px-4 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                {paginatedCvs.map((cv) => {
                  const candidate = cv.candidate
                  const session = cv.recruitment_session_id
                    ? sessionMap.get(cv.recruitment_session_id)
                    : null
                  const sessionLabel = session
                    ? `#${session.intake_code || session.jd_role || 'Phiên'}`
                    : null

                  const offerDetails = parseOfferDetails(cv.note)

                  return (
                    <tr
                      key={cv.id}
                      className="transition-colors hover:bg-stone-50/80 dark:hover:bg-slate-800/30"
                    >
                      {/* 1. Candidate Info */}
                      <td
                        className="py-3.5 px-4 cursor-pointer group/cand"
                        onClick={() => setSelectedCv(cv)}
                        title="Nhấp để xem chi tiết hồ sơ ứng viên"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-stone-900 group-hover/cand:text-emerald-600 dark:text-white dark:group-hover/cand:text-emerald-400 text-left truncate block transition-colors">
                            {candidate?.full_name || 'Ứng viên'}
                          </span>
                          <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 group-hover/cand:text-stone-700 dark:text-slate-400 dark:group-hover/cand:text-slate-300 transition-colors">
                            {candidate?.email && <span>{candidate.email}</span>}
                            {candidate?.phone_number && (
                              <span>• {candidate.phone_number}</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 2. Position & Session */}
                      <td
                        className="py-3.5 px-4 cursor-pointer group/pos"
                        onClick={() => setSelectedCv(cv)}
                        title="Nhấp để xem chi tiết hồ sơ ứng viên"
                      >
                        <div className="space-y-1">
                          <p className="font-semibold text-stone-800 group-hover/pos:text-emerald-600 dark:text-slate-200 dark:group-hover/pos:text-emerald-400 transition-colors">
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

                      {/* 3. Offer Status Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {offerDetails.status === 'ACCEPTED' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Đã tiếp nhận việc
                          </span>
                        ) : offerDetails.status === 'REJECTED' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            Từ chối Offer
                          </span>
                        ) : offerDetails.status === 'OFFER_SENT' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-700 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                            Đã gửi thư Offer
                          </span>
                        ) : offerDetails.status === 'OFFER_SET' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                            Đã có Offer (Chờ gửi)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700 dark:border-purple-900/60 dark:bg-purple-950/40 dark:text-purple-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
                            Chờ thiết lập Offer
                          </span>
                        )}
                      </td>

                      {/* 4. Offer Information */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {offerDetails.salary || offerDetails.startDate ? (
                          <div className="space-y-0.5 text-xs">
                            {offerDetails.salary && (
                              <p className="font-bold text-emerald-700 dark:text-emerald-400">
                                💰 {offerDetails.salary}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500 dark:text-slate-400">
                              {offerDetails.startDate && (
                                <span>Đi làm: {offerDetails.startDate}</span>
                              )}
                              {offerDetails.deadline && (
                                <span>• Hạn: {offerDetails.deadline}</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] italic text-stone-400 dark:text-slate-500">
                            Chưa thiết lập lương & thời gian
                          </span>
                        )}
                      </td>

                      {/* 5. Note */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        {offerDetails.note || cv.note ? (
                          <p
                            className="truncate text-[11px] text-stone-600 dark:text-slate-300"
                            title={offerDetails.note || cv.note || ''}
                          >
                            {offerDetails.note || cv.note}
                          </p>
                        ) : (
                          <span className="text-[11px] text-stone-400 dark:text-slate-500 italic">
                            —
                          </span>
                        )}
                      </td>

                      {/* 6. Actions */}
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-2">
                          {/* Button Set / Edit Offer */}
                          <button
                            type="button"
                            onClick={() => setSettingOfferCv(cv)}
                            className="inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-xs hover:border-emerald-600 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-400 transition cursor-pointer"
                            title="Thiết lập thông tin Offer cho ứng viên"
                          >
                            {offerDetails.salary ? 'Sửa Offer' : 'Thiết lập Offer'}
                          </button>

                          {/* Button Send Offer Email */}
                          <button
                            type="button"
                            onClick={() => setSendingEmailCv(cv)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 transition cursor-pointer shadow-xs"
                            title="Gửi thư mời nhận việc (Offer Letter) qua Gmail"
                          >
                            <svg className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                            Gửi thư Offer
                          </button>

                          {/* Button Change Status */}
                          <button
                            type="button"
                            onClick={() => setStatusModalCv(cv)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 dark:hover:bg-emerald-900/50 transition cursor-pointer shadow-xs"
                            title="Chuyển trạng thái hồ sơ ứng viên"
                          >
                            <svg
                              className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={2.2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-12L21 7.5m0 0L16.5 12M21 7.5H7.5"
                              />
                            </svg>
                            Chuyển trạng thái
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <DataTablePagination
            page={page}
            pageSize={pageSize}
            total={filteredCvs.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            label="ứng viên"
          />
        </div>
      )}

      {/* ── Set Offer Modal ── */}
      <SetOfferModal
        isOpen={Boolean(settingOfferCv)}
        cv={settingOfferCv}
        onClose={() => setSettingOfferCv(null)}
        onSuccess={() => {
          fetchData()
        }}
      />

      {/* ── Send Offer Email Modal ── */}
      {sendingEmailCv && (
        <SendOfferEmailModal
          isOpen={Boolean(sendingEmailCv)}
          cv={sendingEmailCv}
          offerDetails={parseOfferDetails(sendingEmailCv.note)}
          onClose={() => setSendingEmailCv(null)}
          onSuccess={() => {
            fetchData()
          }}
        />
      )}

      {/* ── CV Full Detail Modal ── */}
      <CVDetailModal
        isOpen={Boolean(selectedCv)}
        cv={selectedCv}
        onClose={() => setSelectedCv(null)}
        onUpdateCv={(updated) => {
          if (updated.status && selectedCv && updated.status !== selectedCv.status) {
            handleUpdateStatus(selectedCv.id, updated.status as CvStatus)
          }
          setSelectedCv(updated)
        }}
      />

      {/* ── Change CV Status Modal ── */}
      <ChangeCvStatusModal
        isOpen={Boolean(statusModalCv)}
        cvs={statusModalCv ? [statusModalCv] : []}
        onClose={() => setStatusModalCv(null)}
        onSuccess={() => {
          fetchData()
        }}
        onCustomUpdate={handleUpdateStatus}
      />
    </div>
  )
}
