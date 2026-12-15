import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import { getRolePermissions } from '@/shared/permissions'
import { formatExperienceYears } from '@/shared/experience'
import {
  isSoftSkillType,
  type CVDetail,
  type CVFilterResponse,
} from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { DataTablePagination } from '@/presentation/components/table'
import { ChangeCvStatusModal } from '@/presentation/components/modal/ChangeCvStatusModal'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { CvScoreDetailModal } from '@/presentation/features/cv/components/CvScoreDetailModal'
import {
  formatDateTime,
  getDisplayCvScore,
} from '@/presentation/features/cv/cvHelpers'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
  invalidateCvListCaches,
} from '@/presentation/features/cv/cvQueryCache'
import { toast } from 'sonner'

type ArchiveSortBy = 'updated_at' | 'final_score' | 'experience' | 'name'

function ArchiveIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="4" rx="1" />
      <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </svg>
  )
}

export default function CvArchivePage() {
  const { user } = useAuth()
  const { recruitmentSessionRepository, cvRepository } = useRepository()
  const queryClient = useQueryClient()
  const perms = getRolePermissions(user?.role)
  const canAccess = perms.canManageCvs

  // Filters & sorting (client-side across loaded archived CVs)
  const [selectedSessionId, setSelectedSessionId] = useState<string>('ALL')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<ArchiveSortBy>('updated_at')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Selection & modals
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [detailCv, setDetailCv] = useState<CVDetail | null>(null)
  const [scoreDetailCv, setScoreDetailCv] = useState<CVDetail | null>(null)
  const [statusModalCvs, setStatusModalCvs] = useState<CVDetail[] | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  const sessionsQuery = useQuery({
    queryKey: ['archive-sessions'],
    enabled: canAccess,
    queryFn: async ({ signal }) => {
      const res = await recruitmentSessionRepository.list(
        { page: 1, page_size: 100 },
        signal,
      )
      return res.items || []
    },
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
  })
  const sessions = sessionsQuery.data ?? []

  const sessionById = useMemo(() => {
    const map = new Map<string, RecruitmentSession>()
    for (const s of sessions) {
      map.set(s.id, s)
    }
    return map
  }, [sessions])

  const archiveQueryKey = useMemo(
    () => [Endpoints.CV.FILTER, 'archive', selectedSessionId] as const,
    [selectedSessionId],
  )

  const archiveQuery = useQuery({
    queryKey: archiveQueryKey,
    enabled: canAccess,
    placeholderData: keepPreviousData,
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    queryFn: async ({ signal }) => {
      const client = HttpClient.getAxiosInstance()
      const basePayload: Record<string, unknown> = {
        page: 1,
        page_size: 100,
        expand: 'summary',
        sort: { field: 'updated_at', order: 'desc' },
        cv: { status: 'ARCHIVED' },
      }
      if (selectedSessionId !== 'ALL') {
        basePayload.recruitment_session_id = selectedSessionId
      }

      const firstRes = await client.post<CVFilterResponse<CVDetail>>(
        Endpoints.CV.FILTER,
        basePayload,
        { signal },
      )
      const loaded: CVDetail[] = [...(firstRes.data?.data || [])]
      const total = firstRes.data?.pagination?.total ?? loaded.length

      if (total > 100) {
        const totalPages = Math.min(Math.ceil(total / 100), 5)
        const extraPages = Array.from(
          { length: totalPages - 1 },
          (_, idx) => idx + 2,
        )
        const rest = await Promise.all(
          extraPages.map((p) =>
            client
              .post<CVFilterResponse<CVDetail>>(
                Endpoints.CV.FILTER,
                { ...basePayload, page: p },
                { signal },
              )
              .catch(() => null),
          ),
        )
        for (const res of rest) {
          for (const item of res?.data?.data || []) {
            loaded.push(item)
          }
        }
      }

      const deduped = new Map<string, CVDetail>()
      for (const cv of loaded) {
        if (!cv.recruitment_session_id && selectedSessionId !== 'ALL') {
          cv.recruitment_session_id = selectedSessionId
        }
        if (!deduped.has(cv.id)) {
          deduped.set(cv.id, cv)
        }
      }
      return Array.from(deduped.values())
    },
  })

  const archivedCvs = archiveQuery.data ?? []
  const loading = canAccess && archiveQuery.isLoading

  useEffect(() => {
    setSelectedIds(new Set())
  }, [selectedSessionId])

  useEffect(() => {
    if (archiveQuery.isError) {
      const err: any = archiveQuery.error
      toast.error(
        err?.error?.message ||
          err?.message ||
          'Không thể tải kho lưu trữ hồ sơ.',
      )
    }
  }, [archiveQuery.isError, archiveQuery.error])

  const filteredCvs = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = archivedCvs.filter((cv) => {
      if (!q) return true
      const sess = cv.recruitment_session_id
        ? sessionById.get(cv.recruitment_session_id)
        : undefined
      const haystacks = [
        cv.candidate?.full_name,
        cv.candidate?.email,
        cv.candidate?.phone_number,
        cv.title,
        sess?.jd_role,
        sess?.intake_code,
        ...(cv.skills || cv.skills_preview || []).map((s) => s.name),
      ]
      return haystacks.some((h) => h && h.toLowerCase().includes(q))
    })

    const sorted = [...list].sort((a, b) => {
      let cmp = 0
      if (sortBy === 'updated_at') {
        const tA = new Date(a.updated_at || a.created_at).getTime() || 0
        const tB = new Date(b.updated_at || b.created_at).getTime() || 0
        cmp = tA - tB
      } else if (sortBy === 'final_score') {
        const sA = getDisplayCvScore(a) ?? -1
        const sB = getDisplayCvScore(b) ?? -1
        cmp = sA - sB
      } else if (sortBy === 'experience') {
        const eA = a.total_months_of_experience ?? -1
        const eB = b.total_months_of_experience ?? -1
        cmp = eA - eB
      } else {
        const nA = (a.candidate?.full_name || a.title || '').toLowerCase()
        const nB = (b.candidate?.full_name || b.title || '').toLowerCase()
        cmp = nA.localeCompare(nB, 'vi')
      }
      return sortDir === 'asc' ? cmp : -cmp
    })

    return sorted
  }, [archivedCvs, search, sessionById, sortBy, sortDir])

  const totalPages = Math.max(1, Math.ceil(filteredCvs.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pagedCvs = useMemo(
    () =>
      filteredCvs.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredCvs, safePage, pageSize],
  )

  useEffect(() => {
    setPage(1)
  }, [search, selectedSessionId, sortBy, sortDir])

  const isAllPageSelected =
    pagedCvs.length > 0 && pagedCvs.every((c) => selectedIds.has(c.id))

  const toggleSelectAllPage = () => {
    if (isAllPageSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        for (const c of pagedCvs) next.delete(c.id)
        return next
      })
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        for (const c of pagedCvs) next.add(c.id)
        return next
      })
    }
  }

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectedCvs = useMemo(
    () => archivedCvs.filter((c) => selectedIds.has(c.id)),
    [archivedCvs, selectedIds],
  )

  const handleDownloadFile = async (cv: CVDetail) => {
    setDownloadingId(cv.id)
    try {
      const blob = await cvRepository.downloadCvFile(cv.id)
      const url = URL.createObjectURL(blob)
      const primaryFile =
        cv.primary_file || cv.files?.find((f) => f.is_primary) || cv.files?.[0]
      const fallbackName = `${(cv.candidate?.full_name || cv.title || 'cv').replace(/[<>:"/\\|?*]/g, '-')}.pdf`
      const link = document.createElement('a')
      link.href = url
      link.download = primaryFile?.file_name || fallbackName
      document.body.append(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err: any) {
      toast.error(
        err?.error?.message ||
          err?.message ||
          'Không thể tải tệp CV từ kho lưu trữ.',
      )
    } finally {
      setDownloadingId(null)
    }
  }

  if (!canAccess) {
    return (
      <main className="ws-page">
        <div className="ws-panel ws-empty" role="alert">
          <h2>Không có quyền truy cập</h2>
          <p>Kho lưu trữ hồ sơ chỉ dành cho HR và HR Manager.</p>
        </div>
      </main>
    )
  }

  return (
    <main className="rs-page space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
            <ArchiveIcon />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Kho lưu trữ hồ sơ ứng viên
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Hồ sơ ở trạng thái Lưu trữ từ các phiên bạn phụ trách.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            <strong className="text-slate-800 dark:text-slate-100">
              {filteredCvs.length}
            </strong>{' '}
            hồ sơ
          </span>
          <button
            type="button"
            disabled={archiveQuery.isFetching}
            onClick={() => {
              void sessionsQuery.refetch()
              void archiveQuery.refetch()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2333] transition cursor-pointer disabled:opacity-50"
          >
            <span>↻</span> Làm mới
          </button>
        </div>
      </div>

      {/* Note about cross-session assignment */}
      <div className="rounded-xl border border-sky-200/80 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/25 px-4 py-2.5 text-xs text-sky-800 dark:text-sky-200 flex items-start gap-2">
        <span className="shrink-0 font-bold">ℹ</span>
        <span>
          Có thể khôi phục hồ sơ về phiên gốc; để dùng cho phiên mới, hãy tải CV xuống và tải lên phiên đó.
        </span>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-4 shadow-xs flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[240px] flex-1">
          <svg
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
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
          <input
            type="text"
            aria-label="Tìm kiếm trong kho lưu trữ"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên, email, SĐT, kỹ năng, vị trí..."
            className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] py-2 pl-8.5 pr-3 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
          />
        </div>

        <select
          aria-label="Lọc theo phiên tuyển dụng"
          value={selectedSessionId}
          onChange={(e) => setSelectedSessionId(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:border-emerald-600 focus:outline-none cursor-pointer min-w-[210px]"
        >
          <option value="ALL">Tất cả phiên ({sessions.length})</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.jd_role || 'Phiên tuyển dụng'} (#{s.intake_code || s.id.slice(0, 6)})
              {s.status === 'CLOSED' ? ' — Đã đóng' : ''}
            </option>
          ))}
        </select>

        <div className="flex items-center rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522]">
          <select
            aria-label="Sắp xếp kho lưu trữ"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ArchiveSortBy)}
            className="bg-transparent py-2 pl-3 pr-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
          >
            <option value="updated_at">Ngày lưu trữ</option>
            <option value="final_score">Điểm chấm</option>
            <option value="experience">Kinh nghiệm</option>
            <option value="name">Tên ứng viên</option>
          </select>
          <button
            type="button"
            onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            className="border-l border-slate-200 dark:border-[#222E42] px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2333] rounded-r-xl cursor-pointer"
          >
            {sortDir === 'asc' ? 'Tăng' : 'Giảm'}
          </button>
        </div>
      </div>

      {/* Table Panel */}
      <div className="rs-panel rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs">
        {selectedIds.size > 0 && (
          <div className="border-b border-slate-100 dark:border-[#222E42] bg-emerald-50/40 dark:bg-emerald-950/20 px-5 py-2.5 flex items-center gap-3">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              Đã chọn{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {selectedIds.size}
              </strong>{' '}
              hồ sơ:
            </span>
            <button
              type="button"
              onClick={() => setStatusModalCvs(selectedCvs)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
            >
              Khôi phục / Đổi trạng thái ({selectedIds.size})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1 py-1 cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        )}

        <div className="rs-table-container overflow-x-auto">
          <table className="rs-data-table w-full">
            <thead>
              <tr className="bg-slate-50/70 dark:bg-[#101725] border-b border-slate-200/80 dark:border-[#222E42]">
                <th className="w-10 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={isAllPageSelected}
                    onChange={toggleSelectAllPage}
                    aria-label="Chọn tất cả hồ sơ trên trang"
                    className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                </th>
                <th>Ứng viên</th>
                <th>Phiên tuyển dụng gốc</th>
                <th>Kinh nghiệm &amp; Kỹ năng</th>
                <th style={{ whiteSpace: 'nowrap' }}>Điểm chấm</th>
                <th style={{ whiteSpace: 'nowrap' }}>Lưu trữ lúc</th>
                <th style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>
                    <div className="rs-empty-state py-12 text-center">
                      <div className="text-3xl mb-2">⏳</div>
                      <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                        Đang tải...
                      </h3>
                    </div>
                  </td>
                </tr>
              ) : pagedCvs.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="rs-empty-state py-12 text-center">
                      <div className="text-3xl mb-2">🗄</div>
                      <h3 className="font-semibold text-slate-700 dark:text-slate-200">
                        Chưa có hồ sơ lưu trữ
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        Hồ sơ chuyển sang trạng thái Lưu trữ sẽ xuất hiện tại đây.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                pagedCvs.map((cv) => {
                  const fullName =
                    cv.candidate?.full_name?.trim() ||
                    cv.title ||
                    'Chưa cập nhật tên'
                  const contact = [
                    cv.candidate?.email,
                    cv.candidate?.phone_number,
                  ]
                    .filter(Boolean)
                    .join(' • ')
                  const sess = cv.recruitment_session_id
                    ? sessionById.get(cv.recruitment_session_id)
                    : undefined
                  const expText =
                    cv.total_months_of_experience != null
                      ? formatExperienceYears(cv.total_months_of_experience)
                      : 'Chưa cập nhật'
                  const techSkills = (cv.skills || cv.skills_preview || [])
                    .filter((s) => !isSoftSkillType(s.skill_type))
                    .map((s) => s.name)
                  const totalSkillCount = cv.skills
                    ? techSkills.length
                    : Math.max(techSkills.length, cv.counts?.skills ?? 0)
                  const finalScore = getDisplayCvScore(cv)
                  const isSelected = selectedIds.has(cv.id)

                  return (
                    <tr
                      key={cv.id}
                      onClick={() => setDetailCv(cv)}
                      className={`border-b border-slate-100 dark:border-[#222E42] hover:bg-emerald-50/20 dark:hover:bg-[#161F30]/80 cursor-pointer transition ${
                        isSelected
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                          : ''
                      }`}
                    >
                      <td
                        className="w-10 px-3 py-3 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(cv.id)}
                          aria-label={`Chọn hồ sơ ${fullName}`}
                          className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                      </td>
                      <td>
                        <div className="font-semibold text-xs text-slate-800 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400">
                          {fullName}
                        </div>
                        {contact && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {contact}
                          </div>
                        )}
                      </td>
                      <td>
                        {sess ? (
                          <div>
                            <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                              {sess.jd_role || 'Phiên tuyển dụng'}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              #{sess.intake_code || sess.id.slice(0, 8)} ·{' '}
                              {sess.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td>
                        <div className="text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                          {expText}
                        </div>
                        {techSkills.length > 0 && (
                          <div className="flex flex-wrap gap-1 max-w-[260px]">
                            {techSkills.slice(0, 3).map((sk, idx) => (
                              <span key={`${sk}-${idx}`} className="rs-skill-pill">
                                {sk}
                              </span>
                            ))}
                            {totalSkillCount > 3 && (
                              <span className="rs-skill-pill more">
                                +{totalSkillCount - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {finalScore !== null ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setScoreDetailCv(cv)
                            }}
                            title={`Xem chi tiết điểm chấm CV: ${finalScore.toFixed(1)} / 100`}
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-emerald-200 bg-emerald-50 text-emerald-700 hover:brightness-95 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 transition cursor-pointer"
                          >
                            {finalScore.toFixed(1)}/100
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 italic">
                            Chưa chấm
                          </span>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span className="text-xs text-slate-600 dark:text-slate-300">
                          {formatDateTime(cv.updated_at) || '—'}
                        </span>
                      </td>
                      <td
                        style={{ textAlign: 'center', whiteSpace: 'nowrap' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setStatusModalCvs([cv])}
                            className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition cursor-pointer"
                            title="Đổi trạng thái về phiên gốc"
                          >
                            Khôi phục
                          </button>
                          <button
                            type="button"
                            disabled={downloadingId === cv.id}
                            onClick={() => void handleDownloadFile(cv)}
                            className="rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2333] transition cursor-pointer disabled:opacity-50"
                          >
                            {downloadingId === cv.id ? 'Đang tải...' : 'Tải CV'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          page={safePage}
          pageSize={pageSize}
          total={filteredCvs.length}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n)
            setPage(1)
          }}
          label="hồ sơ"
        />
      </div>

      {/* Modals */}
      <CvScoreDetailModal
        cv={scoreDetailCv}
        isOpen={Boolean(scoreDetailCv)}
        onClose={() => setScoreDetailCv(null)}
        onOpenCvDetail={(cv) => {
          setScoreDetailCv(null)
          setDetailCv(cv)
        }}
      />

      <CVDetailModal
        cv={detailCv}
        isOpen={Boolean(detailCv)}
        statusStage="archive"
        onClose={() => setDetailCv(null)}
        onUpdateCv={(updated) => {
          setDetailCv(updated)
          invalidateCvListCaches(queryClient)
        }}
      />

      <ChangeCvStatusModal
        isOpen={Boolean(statusModalCvs)}
        cvs={statusModalCvs || []}
        stage="archive"
        onClose={() => setStatusModalCvs(null)}
        onSuccess={() => {
          invalidateCvListCaches(queryClient)
        }}
      />
    </main>
  )
}
