import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useRepository } from '@/di/RepositoriesProvider'
import {
  type CreateSessionPayload,
  type RecruitmentSession,
  type SessionCvItem,
  type SessionFormOptions,
  type SessionJdDetail,
} from '@/domain/models/RecruitmentSession'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import {
  CreateSessionModal,
  SessionCardList,
  SessionCvModal,
  SessionCvTable,
  SessionDetailBanner,
  SessionDetailModal,
  SessionFilterBar,
  SessionJdModal,
} from './components'
import './sessions.css'

export default function RecruitmentSessionsPage() {
  const { user } = useAuth()
  const { recruitmentSessionRepository } = useRepository()

  const roleName = (
    typeof user?.role === 'string' ? user.role : user?.role?.name || ''
  ).toLowerCase()
  const isHrManager = roleName === 'hr_manager'
  const isHr = roleName === 'hr'

  // Sessions state
  const [sessions, setSessions] = useState<RecruitmentSession[]>([])
  const [loadingSessions, setLoadingSessions] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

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
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId],
  )

  // CVs in Active Session
  const [sessionCvs, setSessionCvs] = useState<SessionCvItem[]>([])
  const [loadingCvs, setLoadingCvs] = useState(false)
  const [cvSearch, setCvSearch] = useState('')
  const [cvStatusFilter, setCvStatusFilter] = useState('ALL')
  const [submittingCvId, setSubmittingCvId] = useState<string | null>(null)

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

  const [cvModalItem, setCvModalItem] = useState<SessionCvItem | null>(null)
  const [cvModalView, setCvModalView] = useState<'info' | 'file'>('info')
  const [cvFileUrl, setCvFileUrl] = useState<string | null>(null)
  const [loadingCvFile, setLoadingCvFile] = useState(false)
  const [cvFileError, setCvFileError] = useState<string | null>(null)

  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [uploadCvModalOpen, setUploadCvModalOpen] = useState(false)

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev))
    }, 3000)
  }, [])

  // Fetch Sessions & Options
  const fetchSessions = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingSessions(true)
      setErrorMsg(null)
      try {
        const res = await recruitmentSessionRepository.list(
          { page: 1, page_size: 100 },
          signal,
        )
        if (signal?.aborted) return
        setSessions(res.items || [])
        setErrorMsg(null)
      } catch (err: any) {
        if (
          signal?.aborted ||
          err?.name === 'CanceledError' ||
          err?.code === 'ERR_CANCELED' ||
          String(err?.error?.message || '').includes('ERR_CANCELED')
        ) {
          return
        }
        setErrorMsg(
          err?.error?.message ||
            err?.message ||
            'Không thể tải danh sách phiên tuyển dụng.',
        )
      } finally {
        if (!signal?.aborted) {
          setLoadingSessions(false)
        }
      }
    },
    [recruitmentSessionRepository],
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
    [recruitmentSessionRepository],
  )

  useEffect(() => {
    const controller = new AbortController()
    fetchSessions(controller.signal)
    fetchOptions(controller.signal)
    return () => controller.abort()
  }, [fetchSessions, fetchOptions])

  // Fetch CVs when viewing a specific session
  const fetchSessionCvs = useCallback(
    async (sessionId: string, signal?: AbortSignal) => {
      setLoadingCvs(true)
      try {
        const res = await recruitmentSessionRepository.listCvs(
          sessionId,
          {},
          signal,
        )
        if (signal?.aborted) return
        setSessionCvs(res.items || [])
      } catch (err: any) {
        if (
          signal?.aborted ||
          err?.name === 'CanceledError' ||
          err?.code === 'ERR_CANCELED' ||
          String(err?.error?.message || '').includes('ERR_CANCELED')
        ) {
          return
        }
        showToast(
          err?.error?.message ||
            'Không thể tải danh sách hồ sơ của phiên tuyển dụng này.',
        )
      } finally {
        if (!signal?.aborted) {
          setLoadingCvs(false)
        }
      }
    },
    [recruitmentSessionRepository, showToast],
  )

  useEffect(() => {
    if (!activeSessionId) return
    const controller = new AbortController()
    fetchSessionCvs(activeSessionId, controller.signal)
    return () => controller.abort()
  }, [activeSessionId, fetchSessionCvs])

  useEffect(() => {
    return () => {
      if (jdPdfUrl) URL.revokeObjectURL(jdPdfUrl)
      if (cvFileUrl) URL.revokeObjectURL(cvFileUrl)
    }
  }, [jdPdfUrl, cvFileUrl])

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

  // Filtered CVs in Active Session
  const filteredCvs = useMemo(() => {
    const q = cvSearch.trim().toLowerCase()
    return sessionCvs.filter((cv) => {
      if (q) {
        const matchName = cv.full_name.toLowerCase().includes(q)
        const matchEmail = (cv.email || '').toLowerCase().includes(q)
        const matchSkill = (cv.skills || []).some((sk) =>
          sk.toLowerCase().includes(q),
        )
        if (!matchName && !matchEmail && !matchSkill) return false
      }
      if (cvStatusFilter !== 'ALL' && cv.status !== cvStatusFilter) {
        return false
      }
      return true
    })
  }, [sessionCvs, cvSearch, cvStatusFilter])

  // Handlers
  const handleOpenSessionCvs = (sessionId: string) => {
    setCvSearch('')
    setCvStatusFilter('ALL')
    setActiveSessionId(sessionId)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBackToSessions = () => {
    setActiveSessionId(null)
  }

  const handleRefresh = () => {
    showToast('Đang làm mới danh sách dữ liệu...')
    if (activeSessionId) {
      fetchSessionCvs(activeSessionId)
      fetchSessions()
    } else {
      fetchSessions()
    }
  }

  const handleCloseSession = async (session: RecruitmentSession) => {
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn kết thúc phiên tuyển dụng "${session.jd_role || session.intake_code}"?`,
      )
    ) {
      return
    }
    try {
      const updated = await recruitmentSessionRepository.close(session.id)
      setSessions((prev) =>
        prev.map((item) => (item.id === session.id ? updated : item)),
      )
      showToast(
        `Đã kết thúc phiên tuyển dụng ${session.intake_code || session.jd_role}.`,
      )
    } catch (err: any) {
      showToast(err?.error?.message || 'Không thể kết thúc phiên tuyển dụng.')
    }
  }

  const handleApproveCv = async (cv: SessionCvItem) => {
    if (!activeSessionId) return
    setSubmittingCvId(cv.id)
    try {
      const res = await recruitmentSessionRepository.decideCv(
        activeSessionId,
        cv.id,
        {
          action: 'approve',
          reason: 'Duyệt hồ sơ ứng viên trong phiên tuyển dụng',
        },
      )
      setSessionCvs((prev) =>
        prev.map((item) =>
          item.id === cv.id
            ? {
                ...item,
                status: res.status,
                status_label: res.status_label,
              }
            : item,
        ),
      )
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                hired_count: res.hired_count,
                pending_cv_count: res.pending_cv_count,
                total_cv_count: res.total_cv_count,
              }
            : s,
        ),
      )
      setCvModalItem((prev) =>
        prev && prev.id === cv.id
          ? { ...prev, status: res.status, status_label: res.status_label }
          : prev,
      )
      showToast(`Đã duyệt hồ sơ: ${cv.full_name}`)
    } catch (err: any) {
      showToast(err?.error?.message || 'Không thể duyệt hồ sơ này.')
    } finally {
      setSubmittingCvId(null)
    }
  }

  const handleRejectCv = async (cv: SessionCvItem) => {
    if (!activeSessionId) return
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn từ chối hồ sơ của ứng viên "${cv.full_name}"?`,
      )
    ) {
      return
    }
    setSubmittingCvId(cv.id)
    try {
      const res = await recruitmentSessionRepository.decideCv(
        activeSessionId,
        cv.id,
        {
          action: 'reject',
          reason: 'Từ chối hồ sơ ứng viên trong phiên tuyển dụng',
        },
      )
      setSessionCvs((prev) =>
        prev.map((item) =>
          item.id === cv.id
            ? {
                ...item,
                status: res.status,
                status_label: res.status_label,
              }
            : item,
        ),
      )
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                hired_count: res.hired_count,
                pending_cv_count: res.pending_cv_count,
                total_cv_count: res.total_cv_count,
              }
            : s,
        ),
      )
      setCvModalItem((prev) =>
        prev && prev.id === cv.id
          ? { ...prev, status: res.status, status_label: res.status_label }
          : prev,
      )
      showToast(`Đã từ chối hồ sơ: ${cv.full_name}`)
    } catch (err: any) {
      showToast(err?.error?.message || 'Không thể từ chối hồ sơ này.')
    } finally {
      setSubmittingCvId(null)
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
      const detail = await recruitmentSessionRepository.detail(session.id)
      if (detail.job_description) {
        setJdModalData(detail.job_description)
      }
    } catch (err: any) {
      showToast(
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
        showToast(msg)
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
      showToast(msg)
    }
  }

  // CV Modal handlers
  const handleCloseCvModal = () => {
    setCvModalItem(null)
    if (cvFileUrl) {
      URL.revokeObjectURL(cvFileUrl)
      setCvFileUrl(null)
    }
    setCvModalView('info')
    setCvFileError(null)
  }

  const handleOpenCvModal = (cv: SessionCvItem) => {
    if (cvFileUrl) {
      URL.revokeObjectURL(cvFileUrl)
      setCvFileUrl(null)
    }
    setCvModalView('info')
    setCvFileError(null)
    setCvModalItem(cv)
  }

  const loadSessionCvFile = async (sessionId: string, importId: string) => {
    if (cvFileUrl || loadingCvFile) return
    setLoadingCvFile(true)
    setCvFileError(null)
    try {
      const blob = await recruitmentSessionRepository.downloadCvFile(
        sessionId,
        importId,
      )
      const url = URL.createObjectURL(blob)
      setCvFileUrl(url)
    } catch (err: any) {
      let msg = 'Không thể tải file CV từ lưu trữ S3.'
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const json = JSON.parse(text)
          if (json?.error?.message) {
            msg = json.error.message
          }
        } catch {
          // ignore
        }
      } else if (err?.response?.data?.error?.message) {
        msg = err.response.data.error.message
      } else if (err?.error?.message) {
        msg = err.error.message
      } else if (err?.message) {
        msg = err.message
      }
      setCvFileError(msg)
    } finally {
      setLoadingCvFile(false)
    }
  }

  const handleSelectCvView = (nextView: 'info' | 'file') => {
    setCvModalView(nextView)
    if (nextView === 'file' && activeSession && cvModalItem && !cvFileUrl) {
      void loadSessionCvFile(activeSession.id, cvModalItem.id)
    }
  }

  const handleDownloadCv = async () => {
    if (!activeSession || !cvModalItem) return
    try {
      let url = cvFileUrl
      if (!url) {
        setLoadingCvFile(true)
        const blob = await recruitmentSessionRepository.downloadCvFile(
          activeSession.id,
          cvModalItem.id,
        )
        url = URL.createObjectURL(blob)
        setCvFileUrl(url)
        setLoadingCvFile(false)
      }
      const link = document.createElement('a')
      link.href = url
      link.download = cvModalItem.file_name || 'CV_Candidate.pdf'
      document.body.append(link)
      link.click()
      link.remove()
    } catch (err: any) {
      setLoadingCvFile(false)
      let msg = 'Không thể tải xuống file CV.'
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const json = JSON.parse(text)
          if (json?.error?.message) msg = json.error.message
        } catch {
          // ignore
        }
      } else if (err?.response?.data?.error?.message) {
        msg = err.response.data.error.message
      }
      showToast(msg)
    }
  }

  const handleCreateSessionSubmit = async (payload: CreateSessionPayload) => {
    try {
      const created = await recruitmentSessionRepository.create(payload)
      setSessions((prev) => [created, ...prev])
      showToast(
        `Đã mở phiên tuyển dụng mới #${created.intake_code || created.jd_role}!`,
      )
    } catch (err: any) {
      showToast(err?.error?.message || 'Không thể tạo phiên tuyển dụng mới.')
      throw err
    }
  }

  const copyText = (txt: string) => {
    navigator.clipboard
      .writeText(txt)
      .then(() => showToast(`Đã sao chép mã "${txt}" vào bộ nhớ tạm!`))
      .catch(() => showToast(`Mã tiếp nhận: ${txt}`))
  }

  return (
    <div className="rs-page">
      {errorMsg && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            borderRadius: '10px',
            padding: '12px 16px',
            marginBottom: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>⚠️ {errorMsg}</span>
          <button
            type="button"
            className="rs-btn rs-btn-secondary"
            style={{ fontSize: '12px', padding: '4px 10px' }}
            onClick={handleRefresh}
          >
            Thử lại
          </button>
        </div>
      )}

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
            onCloseSession={handleCloseSession}
          />
        </section>
      )}

      {/* VIEW 2: ACTIVE SESSION CV LIST */}
      {activeSession && (
        <section>
          <SessionDetailBanner
            activeSession={activeSession}
            onOpenJdModal={handleOpenJdModal}
            onBackToSessions={handleBackToSessions}
          />

          <SessionCvTable
            sessionLevel={activeSession.jd_level}
            cvSearch={cvSearch}
            setCvSearch={setCvSearch}
            cvStatusFilter={cvStatusFilter}
            setCvStatusFilter={setCvStatusFilter}
            filteredCvs={filteredCvs}
            totalCvs={sessionCvs.length}
            loadingCvs={loadingCvs}
            submittingCvId={submittingCvId}
            onOpenUploadModal={() => setUploadCvModalOpen(true)}
            onOpenCvModal={handleOpenCvModal}
            onApproveCv={handleApproveCv}
            onRejectCv={handleRejectCv}
          />
        </section>
      )}

      {/* MODALS */}
      <SessionCvModal
        cvModalItem={cvModalItem}
        activeSession={activeSession}
        cvModalView={cvModalView}
        loadingCvFile={loadingCvFile}
        cvFileUrl={cvFileUrl}
        cvFileError={cvFileError}
        onClose={handleCloseCvModal}
        onSelectCvView={handleSelectCvView}
        onDownloadCv={handleDownloadCv}
        onLoadSessionCvFile={loadSessionCvFile}
        onApproveCv={handleApproveCv}
        onRejectCv={handleRejectCv}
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
        isOpen={createModalOpen}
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
            fetchSessionCvs(activeSessionId)
          }}
        />
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="rs-toast">
          <span>✅</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  )
}
