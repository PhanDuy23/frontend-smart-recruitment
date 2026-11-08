import { useCallback, useMemo, useState } from 'react'
import { keepPreviousData } from '@tanstack/react-query'
import Sidebar from '@/presentation/components/Sidebar'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import CVFilterBar from './components/CVFilterBar'
import CandidateCard, {
  type CandidateCardData,
} from './components/CandidateCard'
import CVDetailModal from './components/CVDetailModal'
import { useRepository } from '@/di/RepositoriesProvider'
import { type CVDetail } from '@/domain/models/CV'
import {
  DEFAULT_FILTER_STATE,
  buildFilterRequest,
  toNumber,
  type CVFilterFormState,
} from './cvHelpers'

const PAGE_SIZE_OPTIONS = [12, 20, 40, 60, 100] as const

const toCardData = (cv: CVDetail): CandidateCardData => {
  const current =
    cv.work_experiences.find((w) => w.is_current) ?? cv.work_experiences[0]
  const yearsOfExperience =
    cv.total_months_of_experience !== undefined &&
    cv.total_months_of_experience !== null
      ? Math.round((cv.total_months_of_experience / 12) * 10) / 10
      : toNumber(cv.total_years_of_experience)

  return {
    id: cv.id,
    fullName: cv.candidate?.full_name || 'Chưa có tên',
    roleTitle: cv.title || 'Chưa cập nhật vị trí',
    skills: cv.skills.filter((s) => s.skill_type !== 'SOFT').map((s) => s.name),
    yearsOfExperience,
    level: cv.cv_level?.name ?? null,
    status: cv.status,
    processingStatus: cv.processing_status,
    email: cv.candidate?.email,
    currentWork: current
      ? [current.position, current.company_name].filter(Boolean).join(' @ ')
      : null,
    updatedAt: cv.updated_at,
  }
}

export default function CVHubPage() {
  const { user } = useAuth()
  const isAdmin =
    user?.role?.id === Roles.ADMIN ||
    user?.role?.name?.toLowerCase() === 'admin'
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [selectedCvId, setSelectedCvId] = useState<string | null>(null)
  const [filters, setFilters] =
    useState<CVFilterFormState>(DEFAULT_FILTER_STATE)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(20)

  const { cvRepository } = useRepository()

  const requestBody = useMemo(
    () => buildFilterRequest(filters, page, pageSize),
    [filters, page, pageSize],
  )

  const { data, isLoading, isFetching, isError, error, refetch } =
    cvRepository.filter(requestBody, {
      retry: 1,
      placeholderData: keepPreviousData,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      staleTime: Infinity,
    })

  const cvs = useMemo(() => data?.data ?? [], [data])
  const pagination = data?.pagination
  const total = pagination?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const candidates = useMemo(() => cvs.map(toCardData), [cvs])
  const selectedCv = useMemo(
    () => cvs.find((c) => c.id === selectedCvId) ?? null,
    [cvs, selectedCvId],
  )

  const handleFiltersChange = useCallback((next: CVFilterFormState) => {
    setFilters(next)
    setPage(1)
  }, [])

  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, total)

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      if (page <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages)
      } else if (page >= totalPages - 2) {
        pages.push(
          1,
          '...',
          totalPages - 3,
          totalPages - 2,
          totalPages - 1,
          totalPages,
        )
      } else {
        pages.push(1, '...', page - 1, page, page + 1, '...', totalPages)
      }
    }
    return pages
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#FBF9F7] font-sans text-stone-900 dark:bg-[#0B0F17] dark:text-slate-100">
      {isAdmin && (
        <Sidebar onOpenUploadModal={() => setIsUploadModalOpen(true)} />
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="mx-auto w-full max-w-[1600px] space-y-6">
            {/* Header & Filter Bar */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
                    CV Hub
                  </h1>
                  <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
                    Quản lý và lọc hồ sơ ứng viên trực tiếp từ cơ sở dữ liệu
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center rounded-full bg-stone-200/60 px-3 py-1 text-xs font-semibold text-stone-700 dark:bg-[#1E293B] dark:text-slate-300">
                    {total} ứng viên
                  </span>
                  <button
                    id="cv-upload-button"
                    type="button"
                    onClick={() => setIsUploadModalOpen(true)}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    + Tải lên CV
                  </button>
                </div>
              </div>

              <CVFilterBar
                value={filters}
                onChange={handleFiltersChange}
                onRefresh={() => refetch()}
                isFetching={isFetching}
              />
            </div>

            {isLoading && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-36 animate-pulse rounded-2xl border border-stone-200/60 bg-white dark:border-[#222E42] dark:bg-[#131926]"
                  />
                ))}
              </div>
            )}

            {isError && !isLoading && (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/60 py-12 text-center">
                <h4 className="text-sm font-bold text-rose-800">
                  Không thể tải danh sách CV
                </h4>
                <p className="mt-1 max-w-lg text-xs text-rose-600">
                  {error?.error?.message || 'Đã xảy ra lỗi khi gọi API.'}
                </p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Thử lại
                </button>
              </div>
            )}

            {!isLoading && !isError && (
              <div
                className={`grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${isFetching ? 'opacity-60' : ''}`}
              >
                {candidates.length > 0 ? (
                  candidates.map((candidate) => (
                    <CandidateCard
                      key={candidate.id}
                      candidate={candidate}
                      onClick={setSelectedCvId}
                    />
                  ))
                ) : (
                  <div className="col-span-full flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/70 py-16 text-center dark:border-[#222E42] dark:bg-[#131926]/70">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-500 dark:bg-[#1C2638] dark:text-slate-400">
                      <svg
                        className="h-6 w-6"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    </div>
                    <h4 className="mt-3 text-sm font-bold text-stone-800 dark:text-slate-200">
                      Không tìm thấy CV phù hợp
                    </h4>
                    <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
                      Thử thay đổi bộ lọc hoặc bấm "+ Tải lên CV" để thêm CV mới
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Fixed Pagination Bar at bottom */}
        {!isError && total > 0 && (
          <footer className="border-t border-stone-200/80 bg-white/95 px-6 py-3.5 backdrop-blur-md md:px-8 dark:border-[#222E42] dark:bg-[#131926]/95">
            <div className="mx-auto flex w-full max-w-[1600px] flex-col sm:flex-row sm:items-center justify-between gap-4">
              {/* Left: Prev < Page numbers > Next */}
              <div className="flex items-center gap-1.5">
                <button
                  id="cv-page-prev"
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition"
                  aria-label="Trang trước"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2.5"
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>

                {getPageNumbers().map((p, idx) => {
                  if (p === '...') {
                    return (
                      <span
                        key={`dots-${idx}`}
                        className="px-1 text-slate-400 dark:text-slate-500 text-xs font-semibold"
                      >
                        ...
                      </span>
                    )
                  }
                  const pageNum = p as number
                  const isActive = pageNum === page
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setPage(pageNum)}
                      className={`flex h-8 min-w-[32px] px-2 items-center justify-center rounded-lg text-xs font-semibold transition ${
                        isActive
                          ? 'bg-slate-900 text-white dark:bg-[#1C2638] dark:text-white border border-slate-800 dark:border-[#2E3C54] shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#151D2C] hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {pageNum}
                    </button>
                  )
                })}

                <button
                  id="cv-page-next"
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition"
                  aria-label="Trang sau"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2.5"
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
              </div>

              {/* Right: Showing X to Y of Z entries + Show N select */}
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Showing{' '}
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">
                    {rangeStart} to {rangeEnd}
                  </strong>{' '}
                  of{' '}
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">
                    {total}
                  </strong>{' '}
                  entries
                </span>

                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <label htmlFor="cv-page-size" className="sr-only">
                    Số bản ghi mỗi trang
                  </label>
                  <select
                    id="cv-page-size"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value))
                      setPage(1)
                    }}
                    className="rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                  >
                    {PAGE_SIZE_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        Show {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </footer>
        )}
      </div>

      <UploadCvModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />

      <CVDetailModal
        cv={selectedCv}
        isOpen={!!selectedCv}
        onClose={() => setSelectedCvId(null)}
      />
    </div>
  )
}
