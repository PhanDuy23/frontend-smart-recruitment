import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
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
import { ChangeCvStatusModal } from '@/presentation/components/modal/ChangeCvStatusModal'
import { SetOfferModal } from './components/SetOfferModal'
import { OfferFilterBar } from './components/OfferFilterBar'
import { OfferTable } from './components/OfferTable'
import { toast } from 'sonner'
import '@/presentation/features/recruitment-sessions/sessions.css'

export default function OfferManagementPage() {
  const { user } = useAuth()
  const { recruitmentSessionRepository, offerRepository, cvRepository } =
    useRepository()

  const perms = getRolePermissions(user?.role)
  const isHiringManager = !perms.canManageOffers

  // State
  const [sessions, setSessions] = useState<RecruitmentSession[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<OfferStatus>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<OfferCandidateRow[]>([])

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

  // Session map lookup
  const sessionMap = useMemo(() => {
    const map = new Map<string, RecruitmentSession>()
    for (const s of sessions) {
      map.set(s.id, s)
    }
    return map
  }, [sessions])

  // Fetch data from real `/api/v1/offers` + session CVs
  const fetchData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      try {
        const sessRes = await recruitmentSessionRepository
          .list({ page: 1, page_size: 100 }, signal)
          .catch(() => ({ items: [], total: 0 }))
        if (signal?.aborted) return
        const sessionList = sessRes.items || []
        setSessions(sessionList)

        if (!selectedSessionId) {
          setRows([])
          setLoading(false)
          return
        }

        const targetSessionIds =
          selectedSessionId !== 'ALL'
            ? [selectedSessionId]
            : sessionList.map((s) => s.id)

        if (targetSessionIds.length === 0) {
          setRows([])
          setLoading(false)
          return
        }

        const batches = await Promise.all(
          targetSessionIds.map(async (sessionId) => {
            try {
              return await offerRepository.getOfferRowsBySession(
                sessionId,
                signal,
              )
            } catch {
              return []
            }
          }),
        )

        const uniqueMap = new Map<string, OfferCandidateRow>()
        for (const batch of batches) {
          for (const row of batch) {
            if (!uniqueMap.has(row.cv.id)) {
              uniqueMap.set(row.cv.id, row)
            }
          }
        }

        setRows(Array.from(uniqueMap.values()))
      } catch (err: any) {
        if (signal?.aborted) return
        const msg =
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.error?.message ||
          'Không thể tải danh sách ứng viên cho quy trình Offer.'
        toast.error(msg)
      } finally {
        if (!signal?.aborted) {
          setLoading(false)
        }
      }
    },
    [selectedSessionId, recruitmentSessionRepository, offerRepository],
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

  const handleUpdateCvStatus = async (cvId: string, status: CvStatus) => {
    await cvRepository.updateCvStatus(cvId, status)
    setRows((prev) =>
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
  }, [rows, searchTerm, statusFilter, sessionMap])

  useEffect(() => {
    setPage(1)
  }, [searchTerm, statusFilter, selectedSessionId])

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

  return (
    <div className="rs-page">
      {/* ── Filter Controls Bar ── */}
      <OfferFilterBar
        sessions={sessions}
        selectedSessionId={selectedSessionId}
        onSelectSessionId={setSelectedSessionId}
        statusFilter={statusFilter}
        onSelectStatusFilter={setStatusFilter}
        searchTerm={searchTerm}
        onSearchTermChange={setSearchTerm}
        metrics={metrics}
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
        }}
        readOnly={isHiringManager}
      />

      {/* ── Action Modals ── */}
      <CVDetailModal
        isOpen={!!selectedCv}
        onClose={() => setSelectedCv(null)}
        cv={selectedCv}
        readOnly={isHiringManager}
        onUpdateCv={(updated) => {
          setRows((prev) =>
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
            onCustomUpdate={async (cvId: string, status: CvStatus) => {
              await handleUpdateCvStatus(cvId, status)
              toast.success('Đã cập nhật trạng thái ứng viên thành công!')
            }}
            onSuccess={() => {
              fetchData()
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
              setRows((prev) =>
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
              fetchData()
            }}
          />
        </>
      )}
    </div>
  )
}
