// Trang quản lý vòng offer và theo dõi phản hồi ứng viên.
import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { extractApiErrorMessage } from '@/shared/errors'
import { queryKeys } from '@/shared/queryKeys'
import { getRolePermissions } from '@/shared/permissions'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import {
  type OfferCandidateRow,
  type OfferRecord,
} from '@/domain/models/Offer'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
  invalidateCvListCaches,
} from '@/presentation/features/cv/cvQueryCache'
import { ChangeCvStatusModal } from '@/presentation/components/modal/ChangeCvStatusModal'
import { SetOfferModal } from './components/SetOfferModal'
import {
  OfferFilterBar,
  type OfferCvStatusValue,
  type OfferStatusValue,
} from './components/OfferFilterBar'
import { OfferTable } from './components/OfferTable'
import { toast } from 'sonner'
import '@/presentation/features/recruitment-sessions/sessions.css'

export default function OfferManagementPage() {
  const { user } = useAuth()
  const { recruitmentSessionRepository, offerRepository, cvRepository } =
    useRepository()

  const perms = getRolePermissions(user?.role)
  const isHiringManager = !perms.canManageOffers
  const queryClient = useQueryClient()

  // State
  const [selectedSessionId, setSelectedSessionId] = useState<string>('ALL')
  const [cvStatusFilters, setCvStatusFilters] = useState<OfferCvStatusValue[]>([
    'INTERVIEW_PASSED',
  ])
  const [statusFilters, setStatusFilters] = useState<OfferStatusValue[]>([])
  const [searchTerm, setSearchTerm] = useState('')

  // Action modals
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [offerModalConfig, setOfferModalConfig] = useState<{
    isOpen: boolean
    cv: CVDetail | null
    offer: OfferRecord | null
    initialTab: 'info' | 'email'
  }>({
    isOpen: false,
    cv: null,
    offer: null,
    initialTab: 'info',
  })
  const [statusModalCv, setStatusModalCv] = useState<CVDetail | null>(null)

  // Pagination
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const sessionsQuery = useQuery({
    queryKey: queryKeys.sessions.offerList(),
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
  const sessions = useMemo(
    () => (sessionsQuery.data ?? []).filter((s) => s.status === 'OPEN'),
    [sessionsQuery.data],
  )

  useEffect(() => {
    if (
      sessionsQuery.isSuccess &&
      selectedSessionId &&
      selectedSessionId !== 'ALL' &&
      !sessions.some((s) => s.id === selectedSessionId)
    ) {
      setSelectedSessionId('ALL')
    }
  }, [sessionsQuery.isSuccess, selectedSessionId, sessions])

  const offerQueryKey = useMemo(
    () => queryKeys.cvs.offers(selectedSessionId),
    [selectedSessionId],
  )

  const offersQuery = useQuery({
    queryKey: offerQueryKey,
    enabled: Boolean(selectedSessionId),
    placeholderData: keepPreviousData,
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    queryFn: ({ signal }) =>
      selectedSessionId === 'ALL'
        ? offerRepository.getAllOfferRows(signal)
        : offerRepository.getOfferRowsBySession(selectedSessionId, signal),
  })

  const rows = selectedSessionId ? (offersQuery.data ?? []) : []
  const loading = Boolean(selectedSessionId) && offersQuery.isLoading

  useEffect(() => {
    if (offersQuery.isError) {
      toast.error(
        extractApiErrorMessage(
          offersQuery.error,
          'Không thể tải danh sách ứng viên cho quy trình Offer.',
        ),
      )
    }
  }, [offersQuery.isError, offersQuery.error])

  // Session map lookup
  const sessionMap = useMemo(() => {
    const map = new Map<string, RecruitmentSession>()
    for (const s of sessions) {
      map.set(s.id, s)
    }
    return map
  }, [sessions])

  const handleRefresh = () => {
    toast.info('Đang làm mới danh sách Offer & Tiếp nhận...')
    void sessionsQuery.refetch()
    if (selectedSessionId) {
      void offersQuery.refetch()
    }
  }

  const updateCachedRows = (
    updater: (prev: OfferCandidateRow[]) => OfferCandidateRow[],
  ) => {
    queryClient.setQueryData<OfferCandidateRow[]>(offerQueryKey, (prev) =>
      updater(prev ?? []),
    )
    invalidateCvListCaches(queryClient, { skipKey: offerQueryKey })
  }

  const handleUpdateCvStatus = async (cvId: string, status: CvStatus) => {
    await cvRepository.updateCvStatus(cvId, status)
    updateCachedRows((prev) =>
      prev.map((row) =>
        row.cv.id === cvId ? { ...row, cv: { ...row.cv, status } } : row,
      ),
    )
    setSelectedCv((prev) =>
      prev && prev.id === cvId ? { ...prev, status } : prev,
    )
  }

  // Filtered list — only candidates belonging to OPEN sessions
  const filteredRows = useMemo(() => {
    if (!sessionsQuery.isSuccess) return []
    const q = searchTerm.trim().toLowerCase()
    return rows.filter(({ cv, offer }) => {
      if (
        !cv.recruitment_session_id ||
        !sessionMap.has(cv.recruitment_session_id)
      ) {
        return false
      }
      const cvStatusUpper = (cv.status || '').toUpperCase()
      if (
        cvStatusFilters.length > 0 &&
        !cvStatusFilters.includes(cvStatusUpper as OfferCvStatusValue)
      ) {
        return false
      }

      if (q) {
        const candidate = offer?.candidate || cv.candidate
        const name = (candidate?.full_name || '').toLowerCase()
        const email = (candidate?.email || '').toLowerCase()
        const phone = (candidate?.phone_number || '').toLowerCase()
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

      if (statusFilters.length === 0) return true
      const rowStatus = (offer?.status ?? 'PENDING_OFFER') as OfferStatusValue
      return statusFilters.includes(rowStatus)
    })
  }, [
    rows,
    sessionsQuery.isSuccess,
    cvStatusFilters,
    searchTerm,
    statusFilters,
    sessionMap,
  ])

  useEffect(() => {
    setPage(1)
  }, [searchTerm, statusFilters, cvStatusFilters, selectedSessionId])

  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredRows.slice(start, start + pageSize)
  }, [filteredRows, page, pageSize])

  return (
    <div className="rs-page">
      {/* ── Filter Controls Bar ── */}
      <OfferFilterBar
        sessions={sessions}
        selectedSessionId={selectedSessionId}
        onSelectSessionId={setSelectedSessionId}
        cvStatusFilters={cvStatusFilters}
        onSelectCvStatusFilters={setCvStatusFilters}
        statusFilters={statusFilters}
        onSelectStatusFilters={setStatusFilters}
        searchTerm={searchTerm}
        onSearchTermChange={setSearchTerm}
        loading={loading}
        onRefresh={handleRefresh}
      />

      {/* ── Candidates & Offers Table ── */}
      <OfferTable
        rows={paginatedRows}
        totalItems={filteredRows.length}
        loading={loading}
        selectedSessionId={selectedSessionId}
        hasAnyCandidates={rows.length > 0}
        sessionMap={sessionMap}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        onViewCv={setSelectedCv}
        onOpenSetOffer={(row) =>
          setOfferModalConfig({
            isOpen: true,
            cv: row.cv,
            offer: row.offer,
            initialTab: 'info',
          })
        }
        onOpenChangeStatus={setStatusModalCv}
        onClearFilter={() => {
          setSearchTerm('')
          setStatusFilters([])
          setCvStatusFilters([])
        }}
        readOnly={isHiringManager}
      />

      {/* ── Action Modals ── */}
      <CVDetailModal
        isOpen={!!selectedCv}
        onClose={() => setSelectedCv(null)}
        cv={selectedCv}
        session={
          selectedCv?.recruitment_session_id
            ? sessionMap.get(selectedCv.recruitment_session_id) || null
            : null
        }
        statusStage="offer"
        readOnly={isHiringManager}
        onUpdateCv={(updated) => {
          updateCachedRows((prev) =>
            prev.map((row) =>
              row.cv.id === updated.id ? { ...row, cv: updated } : row,
            ),
          )
          setSelectedCv(updated)
        }}
      />

      {!isHiringManager && (
        <>
          <ChangeCvStatusModal
            isOpen={!!statusModalCv}
            onClose={() => setStatusModalCv(null)}
            cvs={statusModalCv ? [statusModalCv] : []}
            stage="offer"
            onCustomUpdate={async (cvId: string, status: CvStatus) => {
              await handleUpdateCvStatus(cvId, status)
              toast.success('Đã cập nhật trạng thái ứng viên thành công!')
            }}
            onSuccess={() => {
              invalidateCvListCaches(queryClient)
              void offersQuery.refetch()
            }}
          />

          <SetOfferModal
            isOpen={offerModalConfig.isOpen}
            onClose={() =>
              setOfferModalConfig((prev) => ({ ...prev, isOpen: false }))
            }
            cv={offerModalConfig.cv}
            offer={offerModalConfig.offer}
            initialTab={offerModalConfig.initialTab}
            onSaved={(savedOffer) => {
              setOfferModalConfig((prev) => ({
                ...prev,
                offer: savedOffer,
              }))
              updateCachedRows((prev) =>
                prev.map((row) =>
                  row.cv.id === savedOffer.cv_id
                    ? {
                        ...row,
                        offer: savedOffer,
                        cv:
                          savedOffer.status === 'ACCEPTED'
                            ? { ...row.cv, status: 'HIRED' }
                            : row.cv,
                      }
                    : row,
                ),
              )
            }}
            onEmailSent={() => {
              invalidateCvListCaches(queryClient)
              void offersQuery.refetch()
            }}
          />
        </>
      )}
    </div>
  )
}
