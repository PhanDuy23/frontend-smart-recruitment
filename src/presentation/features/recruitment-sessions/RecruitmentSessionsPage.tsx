import { useCallback, useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
  invalidateCvListCaches,
} from '@/presentation/features/cv/cvQueryCache'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import { getRolePermissions } from '@/shared/permissions'
import { hmJdApi } from '@/infrastructure/services/hmJdApi'
import { hrManagerJdApi } from '@/infrastructure/services/hrManagerJdApi'
import {
  type CreateSessionPayload,
  type RecruitmentSession,
  type SessionFormOptions,
  type SessionJdDetail,
} from '@/domain/models/RecruitmentSession'
import { Endpoints } from '@/shared/endpoints'
import {
  type CVDetail,
  type CVFilterRequest,
  type CVFilterResponse,
  type CvStatus,
} from '@/domain/models/CV'
import CVFilterBar from '@/presentation/features/cv/components/CVFilterBar'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { JdCvMatchModal } from '@/presentation/features/cv/components/JdCvMatchModal'
import { CvScoreDetailModal } from '@/presentation/features/cv/components/CvScoreDetailModal'
import { CvOcrReviewModal } from '@/presentation/features/cv/components/CvOcrReviewModal'
import { toast } from 'sonner'
import { ConfirmModal } from '@/presentation/components/modal/ConfirmModal'
import { ChangeCvStatusModal } from '@/presentation/components/modal/ChangeCvStatusModal'
import {
  DEFAULT_FILTER_STATE,
  buildFilterRequest,
  type CVFilterFormState,
} from '@/presentation/features/cv/cvHelpers'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import {
  CreateSessionModal,
  GmailSyncBar,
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
  const queryClient = useQueryClient()
  const { recruitmentSessionRepository, cvRepository } = useRepository()

  const perms = getRolePermissions(user?.role)
  const isHrManager = perms.isHrManager
  const isHr = perms.isHr
  const isHiringManager = perms.isHiringManager

  // Sessions state
  const [sessions, setSessions] = useState<RecruitmentSession[]>([])
  const [loadingSessions, setLoadingSessions] = useState(true)

  // Session Filters
  const [sessionSearch, setSessionSearch] = useState('')
  const [sessionStatusFilter, setSessionStatusFilter] = useState('ALL')
  const [sessionHrFilter, setSessionHrFilter] = useState('ALL')

  // Form options (JDs & HRs)
  const [options, setOptions] = useState<SessionFormOptions>({
    jds: [],
    hrs: [],
  })

  // Active Session for CV List View
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    initialSessionId ?? null,
  )
  useEffect(() => {
    setActiveSessionId(initialSessionId ?? null)
  }, [initialSessionId])
  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId],
  )

  // CV Filter state & query
  const [cvFilters, setCvFilters] =
    useState<CVFilterFormState>(DEFAULT_FILTER_STATE)
  const [cvPage, setCvPage] = useState(1)
  const [cvPageSize, setCvPageSize] = useState(10)
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)
  const [jdMatchCv, setJdMatchCv] = useState<CVDetail | null>(null)
  const [scoreDetailCv, setScoreDetailCv] = useState<CVDetail | null>(null)

  const cvFilterRequestBody: CVFilterRequest = useMemo(
    () =>
      activeSessionId
        ? buildFilterRequest(cvFilters, cvPage, cvPageSize, activeSessionId)
        : { page: 1, page_size: 10, expand: 'basic' },
    [cvFilters, cvPage, cvPageSize, activeSessionId],
  )

  const {
    data: cvFilterResponse,
    isLoading: loadingCvs,
    isFetching: isFetchingCvs,
    isError: isCvFilterError,
    error: cvFilterError,
    refetch: refetchBasicCvs,
  } = cvRepository.filter(cvFilterRequestBody, {
    enabled: Boolean(activeSessionId),
    retry: 1,
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const basicCvs = useMemo(() => {
    const raw = cvFilterResponse?.data ?? []
    const seen = new Set<string>()
    return raw.filter((cv) => {
      if (seen.has(cv.id)) return false
      seen.add(cv.id)
      return true
    })
  }, [cvFilterResponse])

  const basicCvIds = useMemo(() => basicCvs.map((cv) => cv.id), [basicCvs])

  const phase2HydrateRequest: CVFilterRequest = useMemo(
    () => ({
      recruitment_session_id: activeSessionId ?? undefined,
      page: 1,
      page_size: Math.max(basicCvIds.length, 1),
      expand: 'full',
      cv: basicCvIds.length > 0 ? { ids: basicCvIds } : undefined,
    }),
    [activeSessionId, basicCvIds],
  )

  const {
    data: hydratedResponse,
    refetch: refetchHydratedCvs,
  } = cvRepository.filter(phase2HydrateRequest, {
    enabled: Boolean(
      activeSessionId && basicCvIds.length > 0 && !isFetchingCvs,
    ),
    retry: 0,
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const sessionCvs = useMemo(() => {
    const hydratedById = new Map<string, CVDetail>()
    for (const fullItem of hydratedResponse?.data ?? []) {
      hydratedById.set(fullItem.id, fullItem)
    }
    return basicCvs.map((basic) => {
      const full = hydratedById.get(basic.id)
      if (!full) return basic
      return {
        ...full,
        jd_match: full.jd_match ?? basic.jd_match ?? null,
        final_score: full.final_score ?? basic.final_score ?? null,
        _hydratedFull: true,
      }
    })
  }, [basicCvs, hydratedResponse])

  const refetchSessionCvs = useCallback(async () => {
    invalidateCvListCaches(queryClient)
    const res = await refetchBasicCvs()
    const ids = (res.data?.data ?? []).map((c) => c.id)
    if (ids.length > 0) {
      void refetchHydratedCvs()
    }
  }, [queryClient, refetchBasicCvs, refetchHydratedCvs])

  const applyCvChangeLocally = useCallback(
    (
      targetIds: string[],
      nextStatus?: CvStatus | string | null,
      updatedCv?: CVDetail,
    ) => {
      if (targetIds.length === 0) return

      const idSet = new Set(targetIds)
      const cvFilterQueryKey = [
        Endpoints.CV.FILTER,
        'POST',
        cvFilterRequestBody,
      ] as const
      const hydrateQueryKey = [
        Endpoints.CV.FILTER,
        'POST',
        phase2HydrateRequest,
      ] as const

      const prevBasic =
        queryClient.getQueryData<CVFilterResponse<CVDetail>>(cvFilterQueryKey)
      const prevHydrated =
        queryClient.getQueryData<CVFilterResponse<CVDetail>>(hydrateQueryKey)

      const resolvedStatus = (updatedCv?.status ?? nextStatus) as
        | CvStatus
        | undefined
      const filterStatusUpper = String(cvFilters.status || '').toUpperCase()
      const nextStatusUpper = resolvedStatus
        ? String(resolvedStatus).toUpperCase()
        : ''

      const matchesCurrentStatusFilter =
        !resolvedStatus ||
        filterStatusUpper === '' ||
        (filterStatusUpper === 'ACTIVE'
          ? nextStatusUpper === 'ACTIVE' || nextStatusUpper === 'DRAFT'
          : nextStatusUpper === filterStatusUpper)

      // Mark background caches stale first so freshly written setQueryData below stays valid.
      invalidateCvListCaches(queryClient, {
        skipKey: cvFilterQueryKey,
        refetchType: 'none',
      })

      const patchItem = (item: CVDetail): CVDetail => {
        if (!idSet.has(item.id)) return item
        if (updatedCv && updatedCv.id === item.id) {
          return {
            ...item,
            ...updatedCv,
            jd_match: updatedCv.jd_match ?? item.jd_match ?? null,
            final_score: updatedCv.final_score ?? item.final_score ?? null,
          }
        }
        return resolvedStatus ? { ...item, status: resolvedStatus } : item
      }

      const previousStatuses = new Map<string, string>()
      for (const item of sessionCvs) {
        if (idSet.has(item.id)) {
          previousStatuses.set(item.id, String(item.status || '').toUpperCase())
        }
      }

      if (prevBasic) {
        let nextData: CVDetail[]
        let nextTotal = prevBasic.pagination?.total ?? prevBasic.data.length

        if (matchesCurrentStatusFilter) {
          nextData = prevBasic.data.map(patchItem)
        } else {
          const beforeCount = prevBasic.data.length
          nextData = prevBasic.data.filter((item) => !idSet.has(item.id))
          const removedCount = beforeCount - nextData.length
          nextTotal = Math.max(0, nextTotal - removedCount)
        }

        const remainingIds: string[] = []
        const seen = new Set<string>()
        for (const item of nextData) {
          if (!seen.has(item.id)) {
            seen.add(item.id)
            remainingIds.push(item.id)
          }
        }

        if (matchesCurrentStatusFilter && prevHydrated) {
          queryClient.setQueryData<CVFilterResponse<CVDetail>>(
            hydrateQueryKey,
            {
              ...prevHydrated,
              data: prevHydrated.data.map(patchItem),
            },
          )
        } else if (!matchesCurrentStatusFilter && prevHydrated && remainingIds.length > 0) {
          const remainingIdSet = new Set(remainingIds)
          const remainingHydrated = prevHydrated.data.filter((item) =>
            remainingIdSet.has(item.id),
          )
          if (remainingHydrated.length === remainingIds.length) {
            const nextHydrateBody: CVFilterRequest = {
              recruitment_session_id: activeSessionId ?? undefined,
              page: 1,
              page_size: Math.max(remainingIds.length, 1),
              expand: 'full',
              cv: { ids: remainingIds },
            }
            queryClient.setQueryData<CVFilterResponse<CVDetail>>(
              [Endpoints.CV.FILTER, 'POST', nextHydrateBody],
              {
                ...prevHydrated,
                data: remainingHydrated,
                pagination: {
                  ...prevHydrated.pagination,
                  total: remainingHydrated.length,
                  page_size: Math.max(remainingIds.length, 1),
                },
              },
            )
          }
        }

        queryClient.setQueryData<CVFilterResponse<CVDetail>>(cvFilterQueryKey, {
          ...prevBasic,
          data: nextData,
          pagination: {
            ...prevBasic.pagination,
            total: nextTotal,
          },
        })
      }

      if (activeSessionId && nextStatusUpper) {
        let pendingDelta = 0
        let hiredDelta = 0
        for (const prevUpper of previousStatuses.values()) {
          const wasPending = prevUpper === 'ACTIVE' || prevUpper === 'DRAFT'
          const isPending =
            nextStatusUpper === 'ACTIVE' || nextStatusUpper === 'DRAFT'
          if (wasPending && !isPending) pendingDelta -= 1
          else if (!wasPending && isPending) pendingDelta += 1

          const wasHired = prevUpper === 'HIRED'
          const isHired = nextStatusUpper === 'HIRED'
          if (!wasHired && isHired) hiredDelta += 1
          else if (wasHired && !isHired) hiredDelta -= 1
        }
        if (pendingDelta !== 0 || hiredDelta !== 0) {
          setSessions((prev) =>
            prev.map((s) =>
              s.id === activeSessionId
                ? {
                    ...s,
                    pending_cv_count: Math.max(
                      0,
                      s.pending_cv_count + pendingDelta,
                    ),
                    hired_count: Math.max(0, s.hired_count + hiredDelta),
                  }
                : s,
            ),
          )
        }
      }
    },
    [
      activeSessionId,
      cvFilterRequestBody,
      cvFilters.status,
      phase2HydrateRequest,
      queryClient,
      sessionCvs,
    ],
  )

  const totalCvs = cvFilterResponse?.pagination?.total ?? 0

  const handleCvFiltersChange = useCallback((next: CVFilterFormState) => {
    setCvFilters(next)
    setCvPage(1)
  }, [])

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

  // Fetch Sessions & Options
  const fetchSessions = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingSessions(true)
      try {
        const res = await recruitmentSessionRepository.list(
          { page: 1, page_size: 100 },
          signal,
        )
        if (signal?.aborted) return
        const items = res.items || []
        if (
          initialSessionId &&
          !items.some((item) => item.id === initialSessionId)
        ) {
          const target = await recruitmentSessionRepository.detail(
            initialSessionId,
            signal,
          )
          if (signal?.aborted) return
          items.push(target)
        }
        setSessions(items)
      } catch (err: any) {
        if (
          signal?.aborted ||
          err?.name === 'CanceledError' ||
          err?.code === 'ERR_CANCELED' ||
          String(err?.error?.message || '').includes('ERR_CANCELED')
        ) {
          return
        }
        const msg =
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.error?.message ||
          err?.message ||
          'Không thể tải danh sách phiên tuyển dụng.'
        toast.error(msg)
      } finally {
        if (!signal?.aborted) {
          setLoadingSessions(false)
        }
      }
    },
    [recruitmentSessionRepository, initialSessionId],
  )


  const fetchOptions = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const opt = await recruitmentSessionRepository.options(signal)
        if (!signal?.aborted) {
          setOptions(opt)
        }
      } catch {
        // Non-fatal if options fail
      }
    },
    [recruitmentSessionRepository, initialSessionId],
  )

  useEffect(() => {
    const controller = new AbortController()
    fetchSessions(controller.signal)
    fetchOptions(controller.signal)
    return () => controller.abort()
  }, [fetchSessions, fetchOptions])

  useEffect(() => {
    return () => {
      if (jdPdfUrl) URL.revokeObjectURL(jdPdfUrl)
    }
  }, [jdPdfUrl])

  // Filtered Sessions
  const filteredSessions = useMemo(() => {
    const q = sessionSearch.trim().toLowerCase()
    return sessions.filter((s) => {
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
    setCvFilters(DEFAULT_FILTER_STATE)
    setCvPage(1)
    setActiveSessionId(sessionId)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBackToSessions = () => {
    setActiveSessionId(null)
  }

  const handleRefresh = () => {
    toast.info('Đang làm mới...')
    if (activeSessionId) {
      refetchSessionCvs()
      fetchSessions()
    } else {
      fetchSessions()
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
      setSessions((prev) =>
        prev.map((item) => (item.id === closingSession.id ? updated : item)),
      )
      toast.success(
        `Đã kết thúc phiên tuyển dụng #${closingSession.intake_code || closingSession.jd_role} thành công!`,
      )
      setClosingSession(null)
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể kết thúc phiên tuyển dụng.')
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
    } catch (err: any) {
      toast.error(
        err?.error?.message || 'Không thể tải chi tiết JD của phiên tuyển dụng.',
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
      } catch (err: any) {
        let msg = 'Không thể tải bản PDF của JD này.'
        if (err?.response?.data instanceof Blob) {
          try {
            const text = await err.response.data.text()
            const json = JSON.parse(text)
            if (json?.error?.message) msg = json.error.message
          } catch {
            // ignore
          }
        } else if (err?.error?.message) {
          msg = err.error.message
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
    } catch (err: any) {
      setLoadingJdPdf(false)
      let msg = 'Không thể xuất file PDF.'
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const json = JSON.parse(text)
          if (json?.error?.message) msg = json.error.message
        } catch {
          // ignore
        }
      } else if (err?.error?.message) {
        msg = err.error.message
      }
      toast.error(msg)
    }
  }

  const handleCreateSessionSubmit = async (payload: CreateSessionPayload) => {
    try {
      const created = await recruitmentSessionRepository.create(payload)
      void queryClient.invalidateQueries({ queryKey: ['recruitment-operations'] })
      setSessions((prev) => [created, ...prev])
      toast.success(
        `Đã mở phiên tuyển dụng mới #${created.intake_code || created.jd_role} thành công!`,
      )
    } catch (err: any) {
      toast.error(err?.error?.message || 'Không thể tạo phiên tuyển dụng mới.')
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
          {isHrManager && (
            <GmailSyncBar
              onSynced={() => {
                handleRefresh()
              }}
            />
          )}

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
            onCloseSession={handleCloseSession}
          />
        </section>
      )}

      {/* VIEW 2: ACTIVE SESSION CV LIST */}
      {activeSession && (
        <section className="space-y-4">
          {isHrManager && (
            <GmailSyncBar
              onSynced={() => {
                handleRefresh()
                refetchSessionCvs()
              }}
            />
          )}

          <SessionDetailBanner
            activeSession={activeSession}
            onOpenJdModal={handleOpenJdModal}
            onBackToSessions={handleBackToSessions}
            onUploadCv={() => setUploadCvModalOpen(true)}
            disableUploadCv={isHiringManager}
          />

          <CVFilterBar
            value={cvFilters}
            onChange={handleCvFiltersChange}
            onRefresh={() => refetchSessionCvs()}
            isFetching={isFetchingCvs}
          />

          {isCvFilterError && (
            <div className="flex items-center justify-between rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              <span>
                ⚠️ Lỗi khi lọc hồ sơ ứng tuyển:{' '}
                {(cvFilterError as any)?.error?.message ||
                  (cvFilterError as any)?.message ||
                  'Không thể tải dữ liệu'}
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
            readOnly={isHiringManager}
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
        isOpen={Boolean(selectedCv)}
        statusStage="screening"
        onClose={() => setSelectedCv(null)}
        onUpdateCv={(updated) => {
          setSelectedCv(updated)
          applyCvChangeLocally([updated.id], updated.status, updated)
        }}
      />

      <ChangeCvStatusModal
        isOpen={Boolean(statusModalCvs)}
        cvs={statusModalCvs || []}
        stage="screening"
        onClose={() => setStatusModalCvs(null)}
        onSuccess={(result) => {
          if (result && result.cvIds.length > 0) {
            applyCvChangeLocally(result.cvIds, result.status)
            return
          }
          refetchSessionCvs()
          fetchSessions()
        }}
      />

      <CvOcrReviewModal
        cv={reviewingOcrCv}
        isOpen={Boolean(reviewingOcrCv)}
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
          isOpen={uploadCvModalOpen}
          sessionId={activeSessionId}
          onClose={() => setUploadCvModalOpen(false)}
          onSuccess={() => {
            refetchSessionCvs()
            fetchSessions()
          }}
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
              ? Phiên sẽ chuyển sang trạng thái đã đóng.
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
