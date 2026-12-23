// Trang quản lý phiên tuyển dụng và danh sách hồ sơ CV trong từng phiên.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  recruitmentSessionDetailRoute,
  recruitmentSessionsIndexRoute,
} from '@/shared/recruitmentSessionRoutes'
import { queryKeys } from '@/shared/queryKeys'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
} from '@/presentation/features/cv/cvQueryCache'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { getRolePermissions } from '@/shared/permissions'
import { hmJdApi } from '@/infrastructure/services/hmJdApi'
import { hrManagerJdApi } from '@/infrastructure/services/hrManagerJdApi'
import {
  getMissingJdFieldsForApproval,
  isValidContactEmail,
} from '@/presentation/features/job-descriptions/constants'
import {
  type CreateSessionPayload,
  type RecruitmentSession,
  type SessionFormOptions,
  type SessionJdDetail,
} from '@/domain/models/RecruitmentSession'
import { type CVDetail, type CvStatus } from '@/domain/models/CV'
import CVFilterBar from '@/presentation/features/cv/components/CVFilterBar'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { JdCvMatchModal } from '@/presentation/features/cv/components/JdCvMatchModal'
import { CvScoreDetailModal } from '@/presentation/features/cv/components/CvScoreDetailModal'
import { CvOcrReviewModal } from '@/presentation/features/cv/components/CvOcrReviewModal'
import { toast } from 'sonner'
import { extractApiErrorMessage, isRequestCanceled } from '@/shared/errors'
import { ConfirmModal } from '@/presentation/components/modal/ConfirmModal'
import { ChangeCvStatusModal } from '@/presentation/components/modal/ChangeCvStatusModal'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import { useSessionCvList } from './hooks/useSessionCvList'
import {
  CreateSessionModal,
  SessionCardList,
  SessionCvTable,
  SessionDetailBanner,
  SessionDetailModal,
  SessionFilterBar,
  SessionJdModal,
} from './components'
import './sessions.css'

export default function RecruitmentSessionsPage({
  initialSessionId,
  initialHrId,
}: { initialSessionId?: string; initialHrId?: string } = {}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { recruitmentSessionRepository, cvRepository } = useRepository()

  const perms = getRolePermissions(user?.role)
  const isHrManager = perms.isHrManager
  const isHr = perms.isHr
  const isHiringManager = perms.isHiringManager

  // Sessions & form options queries
  const sessionsQueryKey = useMemo(
    () => queryKeys.sessions.list(initialSessionId),
    [initialSessionId],
  )

  const sessionsQuery = useQuery({
    queryKey: sessionsQueryKey,
    queryFn: async ({ signal }) => {
      const res = await recruitmentSessionRepository.list(
        { page: 1, page_size: 100 },
        signal,
      )
      const items = [...(res.items || [])]
      if (
        initialSessionId &&
        !items.some((item) => item.id === initialSessionId)
      ) {
        const target = await recruitmentSessionRepository.detail(
          initialSessionId,
          signal,
        )
        items.push(target)
      }
      return items
    },
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    retry: false,
  })
  const sessions = sessionsQuery.data ?? []
  const loadingSessions = sessionsQuery.isLoading

  useEffect(() => {
    if (sessionsQuery.isError && !isRequestCanceled(sessionsQuery.error)) {
      toast.error(
        extractApiErrorMessage(
          sessionsQuery.error,
          'Không thể tải danh sách phiên tuyển dụng.',
        ),
      )
    }
  }, [sessionsQuery.isError, sessionsQuery.errorUpdatedAt, sessionsQuery.error])

  // Session Filters
  const [sessionSearch, setSessionSearch] = useState('')
  const [sessionStatusFilter, setSessionStatusFilter] = useState('OPEN')
  const [sessionHrFilter, setSessionHrFilter] = useState('ALL')

  // Form options (JDs & HRs)
  const optionsQuery = useQuery({
    queryKey: queryKeys.sessions.options(),
    queryFn: ({ signal }) => recruitmentSessionRepository.options(signal),
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    retry: false,
  })
  const options: SessionFormOptions = optionsQuery.data ?? {
    jds: [],
    hrs: [],
  }

  const activeSessionId = initialSessionId ?? null
  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId],
  )
  const isActiveSessionClosed = activeSession?.status === 'CLOSED'
  const isCvListReadOnly = isHiringManager || isActiveSessionClosed

  // CV Filter state & query
  const {
    cvFilters,
    setCvFilters,
    cvPage,
    setCvPage,
    cvPageSize,
    setCvPageSize,
    sessionCvs,
    totalCvs,
    loadingCvs,
    isFetchingCvs,
    isCvFilterError,
    cvFilterError,
    refetchSessionCvs,
    applyCvChangeLocally,
    handleCvFiltersChange,
    resetCvFilters,
  } = useSessionCvList({
    activeSessionId,
    sessionsQueryKey,
  })
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [jdMatchCv, setJdMatchCv] = useState<CVDetail | null>(null)
  const [scoreDetailCv, setScoreDetailCv] = useState<CVDetail | null>(null)

  // Modals state
  const [detailModalSession, setDetailModalSession] =
    useState<RecruitmentSession | null>(null)
  const [jdModalSession, setJdModalSession] =
    useState<RecruitmentSession | null>(null)
  const [jdModalData, setJdModalData] = useState<SessionJdDetail | null>(null)
  const [loadingJdModal, setLoadingJdModal] = useState(false)
  const [jdModalView, setJdModalView] = useState<'info' | 'file'>('info')
  const [jdPdfUrl, setJdPdfUrl] = useState<string | null>(null)
  const [loadingJdPdf, setLoadingJdPdf] = useState(false)

  const [createModalOpen, setCreateModalOpen] = useState(
    Boolean(isHrManager && initialHrId),
  )
  const [uploadCvModalOpen, setUploadCvModalOpen] = useState(false)
  const [reviewingOcrCv, setReviewingOcrCv] = useState<CVDetail | null>(null)

  // Status Change Modal State
  const [statusModalCvs, setStatusModalCvs] = useState<CVDetail[] | null>(null)

  // Confirm close session modal state
  const [closingSession, setClosingSession] =
    useState<RecruitmentSession | null>(null)
  const [isClosingSession, setIsClosingSession] = useState(false)

  useEffect(() => {
    return () => {
      if (jdPdfUrl) URL.revokeObjectURL(jdPdfUrl)
    }
  }, [jdPdfUrl])

  // Filtered Sessions (luôn ưu tiên hiển thị phiên đang mở trước)
  const filteredSessions = useMemo(() => {
    const q = sessionSearch.trim().toLowerCase()
    return sessions
      .filter((s) => {
        if (q) {
          const matchRole = (s.jd_role || '').toLowerCase().includes(q)
          const matchCode = (s.intake_code || '').toLowerCase().includes(q)
          if (!matchRole && !matchCode) return false
        }
        if (sessionStatusFilter !== 'ALL' && s.status !== sessionStatusFilter) {
          return false
        }
        if (sessionHrFilter !== 'ALL') {
          if (sessionHrFilter === 'UNASSIGNED') {
            if (s.assigned_hr_id !== null) return false
          } else {
            if (
              s.assigned_hr_id !== sessionHrFilter &&
              s.assigned_hr_name !== sessionHrFilter
            ) {
              return false
            }
          }
        }
        return true
      })
      .sort((a, b) => (a.status === 'OPEN' ? 0 : 1) - (b.status === 'OPEN' ? 0 : 1))
  }, [sessions, sessionSearch, sessionStatusFilter, sessionHrFilter])

  // Unique HRs for Filter Dropdown
  const hrFilterOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const hr of options.hrs) {
      map.set(hr.id, hr.fullname)
    }
    for (const s of sessions) {
      if (s.assigned_hr_id && s.assigned_hr_name) {
        map.set(s.assigned_hr_id, s.assigned_hr_name)
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [options.hrs, sessions])

  // Handlers
  const handleOpenSessionCvs = (sessionId: string) => {
    resetCvFilters()
    void navigate({
      to: recruitmentSessionDetailRoute,
      params: { sessionId },
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBackToSessions = () => {
    void navigate({ to: recruitmentSessionsIndexRoute })
  }

  const handleRefresh = () => {
    toast.info('Đang làm mới...')
    if (activeSessionId) {
      refetchSessionCvs()
      void sessionsQuery.refetch()
    } else {
      void sessionsQuery.refetch()
    }
  }

  const handleCloseSession = (session: RecruitmentSession) => {
    setClosingSession(session)
  }

  const confirmCloseSession = async () => {
    if (!closingSession) return
    setIsClosingSession(true)
    try {
      const updated = await recruitmentSessionRepository.close(closingSession.id)
      queryClient.setQueryData<RecruitmentSession[]>(
        sessionsQueryKey,
        (prev = []) =>
          prev.map((item) => (item.id === closingSession.id ? updated : item)),
      )
      toast.success(
        `Đã kết thúc phiên tuyển dụng #${closingSession.intake_code || closingSession.jd_role} thành công!`,
      )
      setClosingSession(null)
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(err, 'Không thể kết thúc phiên tuyển dụng.'),
      )
    } finally {
      setIsClosingSession(false)
    }
  }

  // JD Modal handlers
  const handleCloseJdModal = () => {
    setJdModalSession(null)
    if (jdPdfUrl) {
      URL.revokeObjectURL(jdPdfUrl)
      setJdPdfUrl(null)
    }
  }

  const handleOpenJdModal = async (session: RecruitmentSession) => {
    if (jdPdfUrl) {
      URL.revokeObjectURL(jdPdfUrl)
      setJdPdfUrl(null)
    }
    setJdModalSession(session)
    setJdModalView('info')
    setJdModalData(null)
    setLoadingJdModal(true)
    try {
      const [detail, fullJd] = await Promise.all([
        recruitmentSessionRepository.detail(session.id),
        session.jd_id && isHrManager
          ? hrManagerJdApi.detail(session.jd_id).catch(() => null)
          : session.jd_id && isHiringManager
            ? hmJdApi.detail(session.jd_id).catch(() => null)
            : Promise.resolve(null),
      ])

      const mergedJd: SessionJdDetail | null = fullJd
        ? {
          id: fullJd.id,
          role: fullJd.role,
          level: fullJd.level,
          skills: fullJd.skills,
          description: fullJd.description,
          required_experience: fullJd.required_experience,
          min_experience_months: fullJd.min_experience_months,
          benefits: fullJd.benefits,
          employment_type: fullJd.employment_type,
          work_mode: fullJd.work_mode,
          work_location: fullJd.work_location,
          contact_email: fullJd.contact_email,
          contact_phone: fullJd.contact_phone,
          application_instructions: fullJd.application_instructions,
          scoring_weights: fullJd.scoring_weights,
          status: fullJd.status,
        }
        : detail.job_description
          ? { ...detail.job_description }
          : null

      if (mergedJd) {
        setJdModalData(mergedJd)
      }

      // Role HR chỉ nhận SessionJdSummary từ API detail (không có description/benefits);
      // tự động mở tab file PDF nơi backend xuất đầy đủ nội dung JD.
      if (!fullJd && !mergedJd?.description) {
        setJdModalView('file')
        setLoadingJdPdf(true)
        try {
          const blob = await recruitmentSessionRepository.downloadJdPdf(
            session.id,
          )
          setJdPdfUrl(URL.createObjectURL(blob))
        } catch {
          // fallback về tab info nếu PDF lỗi
          setJdModalView('info')
        } finally {
          setLoadingJdPdf(false)
        }
      }
    } catch (err: unknown) {
      toast.error(
        extractApiErrorMessage(
          err,
          'Không thể tải chi tiết JD của phiên tuyển dụng.',
        ),
      )
    } finally {
      setLoadingJdModal(false)
    }
  }

  const handleSelectJdView = async (nextView: 'info' | 'file') => {
    setJdModalView(nextView)
    if (nextView === 'file' && !jdPdfUrl && jdModalSession && !loadingJdPdf) {
      setLoadingJdPdf(true)
      try {
        const blob = await recruitmentSessionRepository.downloadJdPdf(
          jdModalSession.id,
        )
        const nextUrl = URL.createObjectURL(blob)
        setJdPdfUrl(nextUrl)
      } catch (err: unknown) {
        let msg = extractApiErrorMessage(err, 'Không thể tải bản PDF của JD này.')
        const blobData = (err as { response?: { data?: unknown } })?.response?.data
        if (blobData instanceof Blob) {
          try {
            const text = await blobData.text()
            const json = JSON.parse(text)
            if (json?.error?.message) msg = json.error.message
          } catch {
            // ignore
          }
        }
        toast.error(msg)
      } finally {
        setLoadingJdPdf(false)
      }
    }
  }

  const handleDownloadJdPdf = async () => {
    if (!jdModalSession) return
    try {
      let url = jdPdfUrl
      if (!url) {
        setLoadingJdPdf(true)
        const blob = await recruitmentSessionRepository.downloadJdPdf(
          jdModalSession.id,
        )
        url = URL.createObjectURL(blob)
        setJdPdfUrl(url)
        setLoadingJdPdf(false)
      }
      const link = document.createElement('a')
      link.href = url
      const roleTitle = (
        jdModalData?.role ||
        jdModalSession.jd_role ||
        'Tuyen-dung'
      )
        .replace(/[<>:"/\\|?*]/g, '-')
        .trim()
        .slice(0, 100)
      link.download = `JD-${roleTitle}.pdf`
      document.body.append(link)
      link.click()
      link.remove()
    } catch (err: unknown) {
      setLoadingJdPdf(false)
      let msg = extractApiErrorMessage(err, 'Không thể xuất file PDF.')
      const blobData = (err as { response?: { data?: unknown } })?.response?.data
      if (blobData instanceof Blob) {
        try {
          const text = await blobData.text()
          const json = JSON.parse(text)
          if (json?.error?.message) msg = json.error.message
        } catch {
          // ignore
        }
      }
      toast.error(msg)
    }
  }

  const handleCreateSessionSubmit = async (payload: CreateSessionPayload) => {
    let errorToasted = false
    try {
      const selectedJd = options.jds.find((j) => j.id === payload.jd_id)
      let autoApproved = false

      if (isHrManager && selectedJd && selectedJd.status === 'COMPLETED') {
        const jdDetail = await hrManagerJdApi.detail(payload.jd_id)
        const missing = getMissingJdFieldsForApproval({
          role: jdDetail.role,
          level: jdDetail.level,
          description: jdDetail.description,
          mustHaveSkillsCount:
            jdDetail.skills_config?.must_have_skills?.length ?? 0,
          employmentType:
            jdDetail.workplace?.employment_type ?? jdDetail.employment_type,
          workMode: jdDetail.workplace?.work_mode ?? jdDetail.work_mode,
          workLocation:
            jdDetail.workplace?.work_location ?? jdDetail.work_location,
          benefits: jdDetail.benefits,
          contactEmail:
            jdDetail.contact_info?.contact_email ?? jdDetail.contact_email,
          applicationInstructions:
            jdDetail.contact_info?.application_instructions ??
            jdDetail.application_instructions,
        })
        if (missing.length > 0) {
          toast.error(
            `JD chưa đủ thông tin để phê duyệt và mở phiên. Cần bổ sung: ${missing.join(', ')}.`,
          )
          errorToasted = true
          throw new Error('JD_INCOMPLETE')
        }

        const contactEmail =
          jdDetail.contact_info?.contact_email ?? jdDetail.contact_email ?? ''
        if (!isValidContactEmail(contactEmail)) {
          toast.error('Email liên hệ của JD không đúng định dạng.')
          errorToasted = true
          throw new Error('JD_INVALID_EMAIL')
        }

        await hrManagerJdApi.approve(payload.jd_id)
        autoApproved = true
        void queryClient.invalidateQueries({ queryKey: ['hrm-jds'] })
        void queryClient.invalidateQueries({ queryKey: ['hm-jds'] })
        void queryClient.invalidateQueries({
          queryKey: ['hrm-jd-session-summaries'],
        })
        void queryClient.invalidateQueries({
          queryKey: queryKeys.sessions.options(),
        })
      }

      const created = await recruitmentSessionRepository.create(payload)
      void queryClient.invalidateQueries({
        queryKey: queryKeys.operations.snapshot(),
      })
      queryClient.setQueryData<RecruitmentSession[]>(
        sessionsQueryKey,
        (prev = []) => [created, ...prev],
      )
      toast.success(
        autoApproved
          ? `Đã phê duyệt JD và mở phiên tuyển dụng #${created.intake_code || created.jd_role} thành công!`
          : `Đã mở phiên tuyển dụng mới #${created.intake_code || created.jd_role} thành công!`,
      )
    } catch (err: unknown) {
      if (!errorToasted) {
        toast.error(
          extractApiErrorMessage(err, 'Không thể tạo phiên tuyển dụng mới.'),
        )
      }
      throw err
    }
  }

  const copyText = (txt: string) => {
    navigator.clipboard
      .writeText(txt)
      .then(() => toast.success(`Đã sao chép mã "${txt}" vào bộ nhớ tạm!`))
      .catch(() => toast.info(`Mã tiếp nhận: ${txt}`))
  }

  return (
    <div className="rs-page">
      {/* VIEW 1: SESSION LIST */}
      {!activeSession && (
        <section>
          <SessionFilterBar
            sessionSearch={sessionSearch}
            setSessionSearch={setSessionSearch}
            sessionStatusFilter={sessionStatusFilter}
            setSessionStatusFilter={setSessionStatusFilter}
            sessionHrFilter={sessionHrFilter}
            setSessionHrFilter={setSessionHrFilter}
            hrFilterOptions={hrFilterOptions}
            isHr={isHr}
            isHrManager={isHrManager}
            totalFiltered={filteredSessions.length}
            onRefresh={handleRefresh}
            onOpenCreateModal={() => setCreateModalOpen(true)}
          />

          <SessionCardList
            loadingSessions={loadingSessions}
            filteredSessions={filteredSessions}
            isHrManager={isHrManager}
            onOpenSessionCvs={handleOpenSessionCvs}
            onOpenSessionDetail={setDetailModalSession}
            onCloseSession={handleCloseSession}
          />
        </section>
      )}

      {/* VIEW 2: ACTIVE SESSION CV LIST */}
      {activeSession && (
        <section className="space-y-4">
          <SessionDetailBanner
            activeSession={activeSession}
            onOpenJdModal={handleOpenJdModal}
            onBackToSessions={handleBackToSessions}
            onUploadCv={() => setUploadCvModalOpen(true)}
            disableUploadCv={isCvListReadOnly}
          />

          <CVFilterBar
            variant="session"
            value={cvFilters}
            onChange={handleCvFiltersChange}
            onRefresh={() => refetchSessionCvs()}
            isFetching={isFetchingCvs}
          />

          {isCvFilterError && (
            <div className="rs-inline-alert rs-inline-alert--error">
              <span>
                ⚠️ Lỗi khi lọc hồ sơ ứng tuyển:{' '}
                {extractApiErrorMessage(cvFilterError, 'Không thể tải dữ liệu')}
              </span>
              <button
                type="button"
                onClick={() => refetchSessionCvs()}
                className="font-semibold underline hover:no-underline cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          )}

          <SessionCvTable
            sessionLevel={activeSession.jd_level}
            cvs={sessionCvs}
            totalCvs={totalCvs}
            loadingCvs={loadingCvs || isFetchingCvs}
            page={cvPage}
            pageSize={cvPageSize}
            onPageChange={setCvPage}
            onPageSizeChange={(newSize) => {
              setCvPageSize(newSize)
              setCvPage(1)
            }}
            sortField={cvFilters.sortField}
            sortOrder={cvFilters.sortOrder}
            onSort={(field) => {
              setCvFilters((prev) => ({
                ...prev,
                sortField: field,
                sortOrder:
                  prev.sortField === field && prev.sortOrder === 'desc'
                    ? 'asc'
                    : 'desc',
              }))
            }}
            onOpenCvModal={(cv) => setSelectedCv(cv)}
            onOpenScoreModal={(cv) => setScoreDetailCv(cv)}
            onOpenJdMatchModal={(cv) => setJdMatchCv(cv)}
            onOpenOcrReview={(cv) => setReviewingOcrCv(cv)}
            onOpenStatusModal={(cvs) => setStatusModalCvs(cvs)}
            onCvStatusChange={
              isCvListReadOnly
                ? undefined
                : async (cv, status: CvStatus) => {
                  await cvRepository.updateCvStatus(cv.id, status)
                  applyCvChangeLocally([cv.id], status)
                  void sessionsQuery.refetch()
                }
            }
            statusStage="screening"
            readOnly={isCvListReadOnly}
          />
        </section>
      )}

      {/* MODALS */}
      <CvScoreDetailModal
        cv={scoreDetailCv}
        isOpen={Boolean(scoreDetailCv)}
        onClose={() => setScoreDetailCv(null)}
        sessionTitle={activeSession?.jd_role}
        onOpenCvDetail={(cv) => {
          setScoreDetailCv(null)
          setSelectedCv(cv)
        }}
      />

      <JdCvMatchModal
        cv={jdMatchCv}
        isOpen={Boolean(jdMatchCv)}
        onClose={() => setJdMatchCv(null)}
        sessionTitle={activeSession?.jd_role}
        onOpenCvDetail={(cv) => {
          setJdMatchCv(null)
          setSelectedCv(cv)
        }}
      />

      <CVDetailModal
        cv={selectedCv}
        session={activeSessionId ? activeSession : null}
        isOpen={Boolean(selectedCv)}
        statusStage="screening"
        readOnly={isCvListReadOnly}
        onClose={() => setSelectedCv(null)}
        onUpdateCv={(updated) => {
          setSelectedCv(updated)
          applyCvChangeLocally([updated.id], updated.status, updated)
        }}
      />

      <ChangeCvStatusModal
        isOpen={!isCvListReadOnly && Boolean(statusModalCvs)}
        cvs={statusModalCvs || []}
        stage="screening"
        onClose={() => setStatusModalCvs(null)}
        onSuccess={(result) => {
          if (result && result.cvIds.length > 0) {
            applyCvChangeLocally(result.cvIds, result.status)
            return
          }
          refetchSessionCvs()
          void sessionsQuery.refetch()
        }}
      />

      <CvOcrReviewModal
        cv={reviewingOcrCv}
        isOpen={!isCvListReadOnly && Boolean(reviewingOcrCv)}
        onClose={() => setReviewingOcrCv(null)}
        onSuccess={() => {
          setReviewingOcrCv(null)
          refetchSessionCvs()
        }}
      />

      <SessionJdModal
        jdModalSession={jdModalSession}
        jdModalData={jdModalData}
        loadingJdModal={loadingJdModal}
        jdModalView={jdModalView}
        loadingJdPdf={loadingJdPdf}
        jdPdfUrl={jdPdfUrl}
        onClose={handleCloseJdModal}
        onSelectJdView={handleSelectJdView}
        onDownloadJdPdf={handleDownloadJdPdf}
      />

      <SessionDetailModal
        session={detailModalSession}
        onClose={() => setDetailModalSession(null)}
        onCopyText={copyText}
      />

      <CreateSessionModal
        initialHrId={isHrManager ? initialHrId : undefined}
        isOpen={isHrManager && createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        options={options}
        onSubmit={handleCreateSessionSubmit}
      />

      {activeSessionId && (
        <UploadCvModal
          isOpen={!isCvListReadOnly && uploadCvModalOpen}
          sessionId={activeSessionId}
          onClose={() => setUploadCvModalOpen(false)}
          // CvUploadQueueContext tự invalidate cache CV sau khi server nhận xong file.
        />
      )}

      {/* Confirm Close Session Modal */}
      <ConfirmModal
        isOpen={Boolean(closingSession)}
        title="Xác nhận kết thúc phiên tuyển dụng"
        description={
          closingSession ? (
            <span>
              Kết thúc phiên{' '}
              <strong>
                #{closingSession.intake_code || closingSession.jd_role}
              </strong>
              ?
              <br />
              Phiên sẽ chuyển sang trạng thái đã đóng.
            </span>
          ) : (
            ''
          )
        }
        confirmText="Kết thúc phiên"
        cancelText="Hủy bỏ"
        variant="warning"
        isLoading={isClosingSession}
        onConfirm={confirmCloseSession}
        onClose={() => setClosingSession(null)}
      />
    </div>
  )
}
