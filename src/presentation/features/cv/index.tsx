import { useCallback, useEffect, useMemo, useState } from 'react'
import { keepPreviousData } from '@tanstack/react-query'
import Sidebar from '@/presentation/components/Sidebar'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import { DataTablePagination } from '@/presentation/components/table'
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
import { toast } from 'sonner'

const PAGE_SIZE_OPTIONS = [12, 20, 40, 60, 100] as const

const toCardData = (cv: CVDetail): CandidateCardData => {
  const current =
    cv.work_experiences.find((w) => w.is_current) ?? cv.work_experiences[0]
  const yearsOfExperience =
    cv.total_months_of_experience !== undefined &&
    cv.total_months_of_experience !== null
      ? Math.round((cv.total_months_of_experience / 12) * 10) / 10
      : toNumber(cv.total_years_of_experience)

  const primaryFile = cv.files?.find((f) => f.is_primary) ?? cv.files?.[0]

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
    interviewSchedule: cv.interview_schedule,
    fileName: primaryFile?.file_name ?? null,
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
  const [selectedCvId, setSelectedCvId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('cvId')
    }
    return null
  })
  const [deepLinkedCv, setDeepLinkedCv] = useState<CVDetail | null>(null)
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
  const candidates = useMemo(() => cvs.map(toCardData), [cvs])

  const handleSelectCv = useCallback((id: string | null) => {
    setSelectedCvId(id)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      if (id) {
        url.searchParams.set('cvId', id)
      } else {
        url.searchParams.delete('cvId')
      }
      window.history.replaceState({}, '', url.toString())
    }
  }, [])

  // Deep linking: fetch detail if selectedCvId is not in currently loaded cvs
  useEffect(() => {
    if (!selectedCvId) {
      setDeepLinkedCv(null)
      return
    }
    const found = cvs.find((c) => c.id === selectedCvId)
    if (found) {
      setDeepLinkedCv(null)
      return
    }
    let active = true
    cvRepository
      .getCvDetail(selectedCvId)
      .then((detail) => {
        if (active) setDeepLinkedCv(detail)
      })
      .catch(() => {
        if (active) {
          toast.error('Không tìm thấy thông tin hồ sơ từ liên kết.')
          handleSelectCv(null)
        }
      })
    return () => {
      active = false
    }
  }, [selectedCvId, cvs, cvRepository, handleSelectCv])

  const selectedCv = useMemo(
    () =>
      selectedCvId
        ? (cvs.find((c) => c.id === selectedCvId) ?? deepLinkedCv)
        : null,
    [cvs, selectedCvId, deepLinkedCv],
  )

  const handleCvUpdated = useCallback(
    (updatedCv: CVDetail) => {
      if (deepLinkedCv && deepLinkedCv.id === updatedCv.id) {
        setDeepLinkedCv(updatedCv)
      }
      refetch()
    },
    [deepLinkedCv, refetch],
  )

  const handleFiltersChange = useCallback((next: CVFilterFormState) => {
    setFilters(next)
    setPage(1)
  }, [])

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
                      onClick={handleSelectCv}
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
            <div className="mx-auto w-full max-w-[1600px]">
              <DataTablePagination
                page={page}
                pageSize={pageSize}
                total={total}
                onPageChange={setPage}
                onPageSizeChange={(newSize) => {
                  setPageSize(newSize)
                  setPage(1)
                }}
                pageSizeOptions={[...PAGE_SIZE_OPTIONS]}
                label="ứng viên"
                className="!bg-transparent !p-0 !border-0"
              />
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
        onClose={() => handleSelectCv(null)}
        onUpdateCv={handleCvUpdated}
      />
    </div>
  )
}
