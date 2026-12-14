import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/di/RepositoriesProvider'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Endpoints } from '@/shared/endpoints'
import { getRolePermissions } from '@/shared/permissions'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import {
  type OfferCandidateRow,
  type OfferMetricsData,
  type OfferRecord,
  type OfferStatus,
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
  type OfferCvStatusFilter,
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
  const [selectedSessionId, setSelectedSessionId] = useState<string>('')
  const [cvStatusFilter, setCvStatusFilter] =
    useState<OfferCvStatusFilter>('INTERVIEW_PASSED')
  const [statusFilter, setStatusFilter] = useState<OfferStatus>('ALL')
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
    queryKey: ['offer-sessions'],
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

  const offerQueryKey = useMemo(
    () => [Endpoints.CV.FILTER, 'offers', selectedSessionId] as const,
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
      const err: any = offersQuery.error
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.error?.message ||
        'Không thể tải danh sách ứng viên cho quy trình Offer.'
      toast.error(msg)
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

  // Filtered list
  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return rows.filter(({ cv, offer }) => {
      const cvStatusUpper = (cv.status || '').toUpperCase()
      if (cvStatusFilter === 'INTERVIEW_PASSED' && cvStatusUpper !== 'INTERVIEW_PASSED') {
        return false
      }
      if (cvStatusFilter === 'HIRED' && cvStatusUpper !== 'HIRED') {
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

      if (statusFilter === 'ALL') return true
      const rowStatus = offer?.status ?? 'PENDING_OFFER'
      return rowStatus === statusFilter
    })
  }, [rows, cvStatusFilter, searchTerm, statusFilter, sessionMap])

  useEffect(() => {
    setPage(1)
  }, [searchTerm, statusFilter, cvStatusFilter, selectedSessionId])

  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredRows.slice(start, start + pageSize)
  }, [filteredRows, page, pageSize])

  const metrics = useMemo<OfferMetricsData>(() => {
    let pending = 0
    let set = 0
    let sent = 0
    let accepted = 0
    let rejected = 0
    let cancelled = 0

    for (const { offer } of rows) {
      const st = offer?.status ?? 'PENDING_OFFER'
      if (st === 'PENDING_OFFER') pending++
      else if (st === 'OFFER_SET') set++
      else if (st === 'OFFER_SENT') sent++
      else if (st === 'ACCEPTED') accepted++
      else if (st === 'REJECTED') rejected++
      else if (st === 'CANCELLED') cancelled++
    }

    return {
      total: rows.length,
      pending,
      set,
      sent,
      accepted,
      rejected,
      cancelled,
    }
  }, [rows])

  const cvCounts = useMemo(() => {
    let passed = 0
    let hired = 0
    for (const { cv } of rows) {
      const s = (cv.status || '').toUpperCase()
      if (s === 'INTERVIEW_PASSED') passed++
      else if (s === 'HIRED') hired++
    }
    return { passed, hired }
  }, [rows])

  return (
    <div className="rs-page">
      {/* ── Filter Controls Bar ── */}
      <OfferFilterBar
        sessions={sessions}
        selectedSessionId={selectedSessionId}
        onSelectSessionId={setSelectedSessionId}
        cvStatusFilter={cvStatusFilter}
        onSelectCvStatusFilter={setCvStatusFilter}
        statusFilter={statusFilter}
        onSelectStatusFilter={setStatusFilter}
        searchTerm={searchTerm}
        onSearchTermChange={setSearchTerm}
        metrics={metrics}
        cvCounts={cvCounts}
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
        onOpenSendEmail={(row) =>
          setOfferModalConfig({
            isOpen: true,
            cv: row.cv,
            offer: row.offer,
            initialTab: 'email',
          })
        }
        onOpenChangeStatus={setStatusModalCv}
        onClearFilter={() => {
          setSearchTerm('')
          setStatusFilter('ALL')
          setCvStatusFilter('ALL')
        }}
        readOnly={isHiringManager}
      />

      {/* ── Action Modals ── */}
      <CVDetailModal
        isOpen={!!selectedCv}
        onClose={() => setSelectedCv(null)}
        cv={selectedCv}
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
