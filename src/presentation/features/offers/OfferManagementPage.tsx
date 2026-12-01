import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import {
  parseOfferDetails,
  type OfferStatus,
  type OfferMetricsData,
} from '@/domain/models/Offer'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { ChangeCvStatusModal } from '@/presentation/components/modal/ChangeCvStatusModal'
import { SetOfferModal } from './components/SetOfferModal'
import { OfferFilterBar } from './components/OfferFilterBar'
import { OfferTable } from './components/OfferTable'
import { toast } from 'sonner'
import '@/presentation/features/recruitment-sessions/sessions.css'

export default function OfferManagementPage() {
  const { recruitmentSessionRepository, offerRepository, cvRepository } =
    useRepository()

  // State
  const [sessions, setSessions] = useState<RecruitmentSession[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<OfferStatus>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [cvs, setCvs] = useState<CVDetail[]>([])

  // Action modals
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [offerModalConfig, setOfferModalConfig] = useState<{
    isOpen: boolean
    cv: CVDetail | null
    initialTab: 'info' | 'email'
  }>({
    isOpen: false,
    cv: null,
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

  // Fetch data
  const fetchData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      try {
        // 1. Load recruitment sessions list
        const sessRes = await recruitmentSessionRepository
          .list({ page: 1, page_size: 100 }, signal)
          .catch(() => ({ items: [], total: 0 }))
        if (signal?.aborted) return
        const sessionList = sessRes.items || []
        setSessions(sessionList)

        // Không tải ứng viên khi chưa chọn phiên tuyển dụng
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

        const candidateBatches = await Promise.all(
          targetSessionIds.map(async (sessionId) => {
            try {
              return await offerRepository.getOfferCandidatesBySession(
                sessionId,
                signal,
              )
            } catch {
              return []
            }
          }),
        )

        // Deduplicate CVs by id
        const uniqueCvsMap = new Map<string, CVDetail>()
        for (const batch of candidateBatches) {
          for (const c of batch) {
            if (!uniqueCvsMap.has(c.id)) {
              uniqueCvsMap.set(c.id, c)
            }
          }
        }

        setCvs(Array.from(uniqueCvsMap.values()))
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

  const metrics = useMemo<OfferMetricsData>(() => {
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

      {/* ── Candidates Table ── */}
      <OfferTable
        cvs={paginatedCvs}
        totalItems={filteredCvs.length}
        loading={loading}
        selectedSessionId={selectedSessionId}
        hasAnyCandidates={cvs.length > 0}
        sessionMap={sessionMap}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        onViewCv={setSelectedCv}
        onOpenSetOffer={(cv) =>
          setOfferModalConfig({ isOpen: true, cv, initialTab: 'info' })
        }
        onOpenSendEmail={(cv) =>
          setOfferModalConfig({ isOpen: true, cv, initialTab: 'email' })
        }
        onOpenChangeStatus={setStatusModalCv}
        onClearFilter={() => {
          setSearchTerm('')
          setStatusFilter('ALL')
        }}
      />

      {/* ── Action Modals ── */}
      <CVDetailModal
        isOpen={!!selectedCv}
        onClose={() => setSelectedCv(null)}
        cv={selectedCv}
        onUpdateCv={(updated) => {
          setCvs((prev) =>
            prev.map((c) => (c.id === updated.id ? updated : c)),
          )
          setSelectedCv(updated)
        }}
      />

      <ChangeCvStatusModal
        isOpen={!!statusModalCv}
        onClose={() => setStatusModalCv(null)}
        cvs={statusModalCv ? [statusModalCv] : []}
        onCustomUpdate={async (cvId: string, status: CvStatus) => {
          await handleUpdateStatus(cvId, status)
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
        initialTab={offerModalConfig.initialTab}
        onSuccess={(newNote) => {
          if (offerModalConfig.cv) {
            const updatedCv = { ...offerModalConfig.cv, note: newNote }
            setOfferModalConfig((prev) => ({
              ...prev,
              cv: updatedCv,
            }))
            setCvs((prev) =>
              prev.map((c) =>
                c.id === updatedCv.id ? updatedCv : c,
              ),
            )
          }
        }}
        onEmailSent={() => {
          fetchData()
        }}
      />
    </div>
  )
}
