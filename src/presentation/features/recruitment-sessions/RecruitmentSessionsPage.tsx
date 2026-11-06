import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import {
  recruitmentSessionsApi,
  type RecruitmentSession,
  type SessionCvItem,
  type SessionFormOptions,
  type SessionJdDetail,
} from '@/infrastructure/services/recruitmentSessionsApi'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import './sessions.css'

function formatDate(dStr?: string | null): string {
  if (!dStr) return '--'
  const d = new Date(dStr)
  if (Number.isNaN(d.getTime())) return dStr
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

function getHrInitial(name?: string | null): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  return (parts[parts.length - 1]?.[0] || '?').toUpperCase()
}

export default function RecruitmentSessionsPage() {
  const { user } = useAuth()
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

  // Modals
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

  // Create Session Form State
  const [createJdId, setCreateJdId] = useState('')
  const [createIntakeCode, setCreateIntakeCode] = useState('')
  const [createHeadcount, setCreateHeadcount] = useState(1)
  const [createAssignedHrId, setCreateAssignedHrId] = useState('')
  const [createDeadline, setCreateDeadline] = useState('')
  const [createSla, setCreateSla] = useState('')
  const [creatingSession, setCreatingSession] = useState(false)

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev))
    }, 3000)
  }, [])

  // Fetch Sessions & Options
  const fetchSessions = useCallback(async (signal?: AbortSignal) => {
    setLoadingSessions(true)
    setErrorMsg(null)
    try {
      const res = await recruitmentSessionsApi.list(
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
  }, [])

  const fetchOptions = useCallback(async (signal?: AbortSignal) => {
    try {
      const opt = await recruitmentSessionsApi.options(signal)
      if (!signal?.aborted) {
        setOptions(opt)
      }
    } catch {
      // Non-fatal if options fail
    }
  }, [])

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
        const res = await recruitmentSessionsApi.listCvs(sessionId, {}, signal)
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
    [showToast],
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
      const detail = await recruitmentSessionsApi.detail(session.id)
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
        const blob = await recruitmentSessionsApi.downloadJdPdf(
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
        const blob = await recruitmentSessionsApi.downloadJdPdf(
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
      const blob = await recruitmentSessionsApi.downloadCvFile(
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
        const blob = await recruitmentSessionsApi.downloadCvFile(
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
      const updated = await recruitmentSessionsApi.close(session.id)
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
      const res = await recruitmentSessionsApi.decideCv(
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
      const res = await recruitmentSessionsApi.decideCv(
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

  const handleOpenCreateModal = () => {
    setCreateJdId('')
    setCreateIntakeCode('')
    setCreateHeadcount(1)
    setCreateAssignedHrId('')
    setCreateDeadline('2026-12-15')
    setCreateSla('2026-12-30')
    setCreateModalOpen(true)
  }

  const handleSelectCreateJd = (jdId: string) => {
    setCreateJdId(jdId)
    const found = options.jds.find((j) => j.id === jdId)
    if (found && !createIntakeCode) {
      const slug = found.role
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 24)
      setCreateIntakeCode(`${slug}-${Math.floor(100 + Math.random() * 900)}`)
    }
  }

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!createJdId) return
    setCreatingSession(true)
    try {
      const created = await recruitmentSessionsApi.create({
        jd_id: createJdId,
        intake_code: createIntakeCode.trim() || null,
        headcount: Number(createHeadcount) || 1,
        assigned_hr_id: createAssignedHrId || null,
        application_deadline: createDeadline
          ? new Date(`${createDeadline}T23:59:59Z`).toISOString()
          : null,
        sla_due_at: createSla
          ? new Date(`${createSla}T17:00:00Z`).toISOString()
          : null,
      })
      setSessions((prev) => [created, ...prev])
      setCreateModalOpen(false)
      showToast(
        `Đã mở phiên tuyển dụng mới #${created.intake_code || created.jd_role}!`,
      )
    } catch (err: any) {
      showToast(
        err?.error?.message || 'Không thể tạo phiên tuyển dụng mới.',
      )
    } finally {
      setCreatingSession(false)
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
      {/* ======================================================== */}
      {/* VIEW 1: SESSION LIST (CARD GRID)                         */}
      {/* ======================================================== */}
      {!activeSession && (
        <section>
          {/* Filter Bar */}
          <div className="rs-filter-bar">
            <div className="rs-filter-left">
              <div className="rs-search-wrap">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  type="text"
                  className="rs-search-input"
                  placeholder="Tìm kiếm theo vị trí hoặc mã intake..."
                  value={sessionSearch}
                  onChange={(e) => setSessionSearch(e.target.value)}
                />
              </div>

              <select
                className="rs-filter-select"
                value={sessionStatusFilter}
                onChange={(e) => setSessionStatusFilter(e.target.value)}
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="OPEN">Đang mở (OPEN)</option>
                <option value="CLOSED">Đã kết thúc (CLOSED)</option>
              </select>

              {!isHr && (
                <select
                  className="rs-filter-select"
                  value={sessionHrFilter}
                  onChange={(e) => setSessionHrFilter(e.target.value)}
                >
                  <option value="ALL">Tất cả HR phụ trách</option>
                  {hrFilterOptions.map((hr) => (
                    <option key={hr.id} value={hr.id}>
                      {hr.name}
                    </option>
                  ))}
                  <option value="UNASSIGNED">Chưa phân công</option>
                </select>
              )}
            </div>

            <div className="rs-heading-actions">
              <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                Hiển thị <strong>{filteredSessions.length}</strong> phiên tuyển
                dụng
              </span>
              <button
                type="button"
                className="rs-btn rs-btn-secondary"
                onClick={handleRefresh}
              >
                <span>↻</span> Làm mới
              </button>
              {isHrManager && (
                <button
                  type="button"
                  className="rs-btn rs-btn-primary"
                  onClick={handleOpenCreateModal}
                >
                  <span>＋</span> Mở phiên tuyển dụng mới
                </button>
              )}
            </div>
          </div>

          {errorMsg && (
            <div
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#dc2626',
                padding: '12px 16px',
                borderRadius: '10px',
                marginBottom: '20px',
                fontSize: '13px',
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Session Cards Grid */}
          <div className="rs-cards-grid">
            {loadingSessions ? (
              <div className="rs-empty-state">
                <div className="rs-empty-state-icon">⏳</div>
                <h3>Đang tải danh sách phiên tuyển dụng...</h3>
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="rs-empty-state">
                <div className="rs-empty-state-icon">🔍</div>
                <h3>Không tìm thấy phiên tuyển dụng nào</h3>
                <p>Thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc.</p>
              </div>
            ) : (
              filteredSessions.map((s) => {
                const hrInitial = getHrInitial(s.assigned_hr_name)
                const hired = s.hired_count || 0
                const progressPercent = Math.min(
                  100,
                  Math.round((hired / Math.max(1, s.headcount)) * 100),
                )
                const pendingCount = s.pending_cv_count || 0

                return (
                  <div
                    key={s.id}
                    className="rs-session-card"
                    onClick={() => handleOpenSessionCvs(s.id)}
                  >
                    <div>
                      {/* Dòng 1: Title - Status */}
                      <div className="rs-card-top-row">
                        <h3 className="rs-card-title">
                          {s.jd_role || 'Vị trí tuyển dụng'}
                        </h3>
                        {s.status === 'OPEN' ? (
                          <span className="rs-status-badge-dot open">
                            <span className="dot" /> Đang mở
                          </span>
                        ) : (
                          <span className="rs-status-badge-dot closed">
                            <span className="dot" /> Đã kết thúc
                          </span>
                        )}
                      </div>

                      {/* Dòng 2: Level - Intake Code */}
                      <div className="rs-card-subtitle">
                        {s.jd_level ? (
                          <span className="rs-card-level-tag">
                            {s.jd_level}
                          </span>
                        ) : (
                          <span className="rs-card-level-tag unranked">
                            Chưa phân cấp
                          </span>
                        )}
                        <span className="rs-card-code">
                          #{s.intake_code || 'no-code'}
                        </span>
                      </div>

                      {/* Dòng 3: Hạn hồ sơ - SLA */}
                      <div className="rs-card-dates-row">
                        <span>
                          Hạn hồ sơ:{' '}
                          <strong>{formatDate(s.application_deadline)}</strong>
                        </span>
                        <span className="rs-dates-sep">•</span>
                        <span>
                          SLA: <strong>{formatDate(s.sla_due_at)}</strong>
                        </span>
                      </div>

                      {/* Progress Section: Vạch tiến độ và x/x đã tuyển */}
                      <div className="rs-card-progress-section">
                        <div className="rs-progress-header">
                          <span className="rs-progress-label">
                            Tiến độ tuyển dụng
                          </span>
                          <span className="rs-progress-stat">
                            <strong>
                              {hired}/{s.headcount}
                            </strong>{' '}
                            đã tuyển
                          </span>
                        </div>
                        <div className="rs-progress-track">
                          <div
                            className={`rs-progress-fill ${progressPercent === 100 ? 'done' : ''}`}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Card Footer: HR & "x CV chờ duyệt" & Kết thúc */}
                    <div
                      className="rs-card-footer"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="rs-card-footer-left">
                        {s.assigned_hr_name ? (
                          <>
                            <div className="rs-mini-avatar">{hrInitial}</div>
                            <span
                              style={{ fontSize: '11.5px', fontWeight: 500 }}
                            >
                              {s.assigned_hr_name}
                            </span>
                          </>
                        ) : (
                          <span
                            style={{
                              fontSize: '11px',
                              color: '#a8a29e',
                              fontStyle: 'italic',
                            }}
                          >
                            Chưa gán HR
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                        }}
                      >
                        <button
                          type="button"
                          className="rs-card-cv-counter"
                          onClick={() => handleOpenSessionCvs(s.id)}
                          title="Xem danh sách hồ sơ ứng tuyển"
                        >
                          {pendingCount} CV chờ duyệt &rarr;
                        </button>
                        {isHrManager && s.status === 'OPEN' && (
                          <button
                            type="button"
                            className="rs-action-btn-finish"
                            onClick={() => handleCloseSession(s)}
                            title="Kết thúc phiên"
                          >
                            Kết thúc
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </section>
      )}

      {/* ======================================================== */}
      {/* VIEW 2: CV LIST IN A SESSION (TABULAR LIST FORMAT)       */}
      {/* ======================================================== */}
      {activeSession && (
        <section>
          {/* Banner Summary of Selected Session */}
          <div className="rs-session-banner">
            <div className="rs-banner-left">
              <div className="rs-banner-info">
                <h2>
                  <span>{activeSession.jd_role || 'Vị trí tuyển dụng'}</span>
                  {activeSession.jd_level ? (
                    <span className="rs-card-level-tag">
                      {activeSession.jd_level}
                    </span>
                  ) : (
                    <span className="rs-card-level-tag unranked">
                      Chưa phân cấp
                    </span>
                  )}
                  {activeSession.status === 'OPEN' ? (
                    <span className="rs-status-badge-dot open">
                      <span className="dot" /> Đang mở
                    </span>
                  ) : (
                    <span className="rs-status-badge-dot closed">
                      <span className="dot" /> Đã kết thúc
                    </span>
                  )}
                </h2>
                <div className="rs-banner-meta">
                  <span>
                    Mã:{' '}
                    <code className="rs-card-code">
                      #{activeSession.intake_code || 'no-code'}
                    </code>
                  </span>
                  <span>
                    Tiến độ tuyển:{' '}
                    <strong>
                      {activeSession.hired_count || 0}/{activeSession.headcount}{' '}
                      đã tuyển
                    </strong>
                  </span>
                  <span>
                    Hạn nộp:{' '}
                    <strong>
                      {formatDate(activeSession.application_deadline)}
                    </strong>
                  </span>
                  <span>
                    SLA: <strong>{formatDate(activeSession.sla_due_at)}</strong>
                  </span>
                  <span>
                    HR phụ trách:{' '}
                    <strong>
                      {activeSession.assigned_hr_name || 'Chưa phân công'}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                className="rs-btn rs-btn-secondary"
                onClick={() => handleOpenJdModal(activeSession)}
              >
                Xem JD
              </button>
              <button
                type="button"
                className="rs-back-btn"
                onClick={handleBackToSessions}
              >
                <span>&larr;</span> Quay lại danh sách phiên
              </button>
            </div>
          </div>

          {/* Table Panel of CVs inside this Session */}
          <div className="rs-panel">
            <div className="rs-table-toolbar">
              <div className="rs-table-toolbar-left">
                <div className="rs-search-wrap">
                  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                  <input
                    type="text"
                    className="rs-search-input"
                    placeholder="Tìm theo tên ứng viên, kỹ năng hoặc email..."
                    value={cvSearch}
                    onChange={(e) => setCvSearch(e.target.value)}
                  />
                </div>

                <select
                  className="rs-filter-select"
                  value={cvStatusFilter}
                  onChange={(e) => setCvStatusFilter(e.target.value)}
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="PENDING">Chờ duyệt</option>
                  <option value="APPROVED">Đã duyệt</option>
                  <option value="REJECTED">Từ chối</option>
                </select>

                <button
                  type="button"
                  className="rs-btn rs-btn-primary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    padding: '8px 14px',
                    whiteSpace: 'nowrap',
                  }}
                  onClick={() => setUploadCvModalOpen(true)}
                >
                  <svg
                    style={{ width: '14px', height: '14px' }}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4v16m8-8H4"
                    />
                  </svg>
                  Tải lên CV
                </button>
              </div>

              <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                Hiển thị <strong>{filteredCvs.length}</strong> hồ sơ ứng tuyển
              </div>
            </div>

            {/* CV Data Table */}
            <div className="rs-table-container">
              <table className="rs-data-table">
                <thead>
                  <tr>
                    <th>Họ và tên ứng viên</th>
                    <th>Kinh nghiệm</th>
                    <th>Kỹ năng nổi bật</th>
                    <th style={{ minWidth: '140px', whiteSpace: 'nowrap' }}>
                      Trạng thái
                    </th>
                    <th style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loadingCvs ? (
                    <tr>
                      <td colSpan={5}>
                        <div className="rs-empty-state">
                          <div className="rs-empty-state-icon">⏳</div>
                          <h3>Đang tải danh sách hồ sơ ứng tuyển...</h3>
                        </div>
                      </td>
                    </tr>
                  ) : filteredCvs.length === 0 ? (
                    <tr>
                      <td colSpan={5}>
                        <div className="rs-empty-state">
                          <div className="rs-empty-state-icon">📄</div>
                          <h3>Chưa có hồ sơ ứng tuyển nào khớp bộ lọc</h3>
                          <p>
                            Ứng viên gửi email ứng tuyển chứa mã intake sẽ xuất
                            hiện tự động tại đây.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredCvs.map((cv) => {
                      const statusCls = cv.status.toLowerCase()
                      const isBusy = submittingCvId === cv.id
                      return (
                        <tr key={cv.id}>
                          <td>
                            <span className="rs-candidate-name">
                              {cv.full_name}
                            </span>
                            <span className="rs-candidate-email">
                              {cv.email || '--'} • {cv.phone || '--'}
                            </span>
                          </td>
                          <td>
                            <span
                              style={{ fontWeight: 600, color: '#334155' }}
                            >
                              {cv.experience_label}
                            </span>
                          </td>
                          <td>
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '4px',
                                maxWidth: '340px',
                              }}
                            >
                              {(cv.skills || []).slice(0, 3).map((sk, idx) => (
                                <span
                                  key={`${sk}-${idx}`}
                                  className="rs-skill-pill"
                                  style={{
                                    fontSize: '11px',
                                    padding: '2px 8px',
                                  }}
                                >
                                  {sk}
                                </span>
                              ))}
                              {(cv.skills || []).length > 3 && (
                                <span
                                  className="rs-skill-pill more"
                                  style={{ fontSize: '10px' }}
                                >
                                  +{cv.skills.length - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span className={`rs-cv-status-text ${statusCls}`}>
                              {cv.status_label}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <div
                              style={{
                                display: 'inline-flex',
                                gap: '8px',
                                justifyContent: 'center',
                              }}
                            >
                              <button
                                type="button"
                                className="rs-btn-cv-view"
                                onClick={() => handleOpenCvModal(cv)}
                                title="Xem chi tiết CV"
                              >
                                Xem CV
                              </button>
                              <button
                                type="button"
                                className="rs-btn-cv-approve"
                                disabled={isBusy}
                                onClick={() => handleApproveCv(cv)}
                                title="Duyệt hồ sơ này"
                              >
                                Duyệt
                              </button>
                              <button
                                type="button"
                                className="rs-btn-cv-reject"
                                disabled={isBusy}
                                onClick={() => handleRejectCv(cv)}
                                title="Từ chối hồ sơ này"
                              >
                                Từ chối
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

            <div className="rs-table-footer">
              <div>
                Hiển thị{' '}
                <span>
                  {filteredCvs.length === 0 ? '0' : `1 - ${filteredCvs.length}`}
                </span>{' '}
                trên tổng số <strong>{sessionCvs.length}</strong> hồ sơ
              </div>
              <div className="rs-pagination-actions">
                <button type="button" className="rs-page-btn" disabled>
                  &larr; Trước
                </button>
                <span style={{ fontWeight: 600, padding: '0 4px' }}>1</span>
                <button type="button" className="rs-page-btn" disabled>
                  Sau &rarr;
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: VIEW CV DETAIL                                  */}
      {/* ======================================================== */}
      {cvModalItem && (
        <div
          className="rs-modal-backdrop"
          onClick={handleCloseCvModal}
        >
          <div
            className="rs-modal-dialog"
            style={{
              maxWidth: cvModalView === 'file' ? '860px' : '640px',
              transition: 'max-width 0.2s ease',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rs-modal-header">
              <div>
                <h2>{cvModalItem.full_name}</h2>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#64748b',
                    marginTop: '2px',
                  }}
                >
                  {activeSession?.jd_role || cvModalItem.title} • #
                  {activeSession?.intake_code || ''}
                </div>
              </div>
              <button
                type="button"
                className="rs-modal-close-btn"
                onClick={handleCloseCvModal}
              >
                &times;
              </button>
            </div>
            <div
              className="rs-modal-body"
              style={{ maxHeight: '76vh', overflowY: 'auto' }}
            >
              {/* 2-option View Switcher: Xem thông tin vs Xem file CV */}
              <div
                style={{
                  display: 'inline-flex',
                  background: '#f1f5f9',
                  padding: '4px',
                  borderRadius: '10px',
                  marginBottom: '18px',
                  gap: '4px',
                }}
              >
                <button
                  type="button"
                  onClick={() => handleSelectCvView('info')}
                  style={{
                    padding: '7px 16px',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background:
                      cvModalView === 'info' ? '#ffffff' : 'transparent',
                    color: cvModalView === 'info' ? '#0f172a' : '#64748b',
                    boxShadow:
                      cvModalView === 'info'
                        ? '0 1px 2px rgba(15, 23, 42, 0.08)'
                        : 'none',
                    transition: 'all 0.15s',
                  }}
                >
                  Xem thông tin ứng viên
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectCvView('file')}
                  style={{
                    padding: '7px 16px',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background:
                      cvModalView === 'file' ? '#ffffff' : 'transparent',
                    color: cvModalView === 'file' ? '#0f172a' : '#64748b',
                    boxShadow:
                      cvModalView === 'file'
                        ? '0 1px 2px rgba(15, 23, 42, 0.08)'
                        : 'none',
                    transition: 'all 0.15s',
                  }}
                >
                  Xem file CV gốc (PDF/DOCX)
                </button>
              </div>

              {cvModalView === 'file' ? (
                loadingCvFile ? (
                  <div
                    style={{
                      padding: '48px 20px',
                      textAlign: 'center',
                      color: '#64748b',
                      fontSize: '13.5px',
                    }}
                  >
                    ⏳ Đang tải file CV từ lưu trữ S3...
                  </div>
                ) : cvFileError ? (
                  <div
                    style={{
                      padding: '16px 20px',
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: '10px',
                      color: '#991b1b',
                      fontSize: '13px',
                      lineHeight: 1.6,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        marginBottom: '6px',
                        fontSize: '13.5px',
                      }}
                    >
                      ⚠️ Không thể tải file từ S3
                    </div>
                    <div>{cvFileError}</div>
                    <div style={{ marginTop: '12px' }}>
                      <button
                        type="button"
                        className="rs-btn rs-btn-secondary"
                        style={{ fontSize: '12px', padding: '5px 12px' }}
                        onClick={() => {
                          if (activeSession && cvModalItem) {
                            void loadSessionCvFile(
                              activeSession.id,
                              cvModalItem.id,
                            )
                          }
                        }}
                      >
                        🔄 Thử tải lại
                      </button>
                    </div>
                  </div>
                ) : cvFileUrl ? (
                  <div>
                    {cvModalItem.file_name?.toLowerCase().endsWith('.pdf') ||
                    (!cvModalItem.file_name?.toLowerCase().endsWith('.docx') &&
                      !cvModalItem.file_name?.toLowerCase().endsWith('.doc')) ? (
                      <iframe
                        title={`CV - ${cvModalItem.full_name}`}
                        src={`${cvFileUrl}#toolbar=0&navpanes=0&view=FitH`}
                        style={{
                          width: '100%',
                          height: '62vh',
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          background: '#f8fafc',
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          padding: '36px 20px',
                          textAlign: 'center',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                        }}
                      >
                        <div style={{ fontSize: '36px', marginBottom: '10px' }}>
                          📝
                        </div>
                        <div
                          style={{
                            fontWeight: 600,
                            color: '#1e293b',
                            marginBottom: '6px',
                          }}
                        >
                          {cvModalItem.file_name || 'Candidate_CV.docx'}
                        </div>
                        <p
                          style={{
                            fontSize: '13px',
                            color: '#64748b',
                            maxWidth: '440px',
                            margin: '0 auto 16px',
                          }}
                        >
                          File ở định dạng Word (.doc/.docx). Trình duyệt không
                          hỗ trợ xem nhúng trực tiếp, bạn có thể tải file về để xem
                          nội dung đầy đủ.
                        </p>
                        <button
                          type="button"
                          className="rs-btn rs-btn-primary"
                          onClick={handleDownloadCv}
                        >
                          ↓ Tải file Word về máy
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '36px 20px',
                      textAlign: 'center',
                      color: '#64748b',
                      fontSize: '13.5px',
                    }}
                  >
                    Chưa có file xem trước. Nhấn vào nút bên dưới để tải file.
                    <div style={{ marginTop: '12px' }}>
                      <button
                        type="button"
                        className="rs-btn rs-btn-primary"
                        onClick={() => {
                          if (activeSession && cvModalItem) {
                            void loadSessionCvFile(
                              activeSession.id,
                              cvModalItem.id,
                            )
                          }
                        }}
                      >
                        Tải file CV từ S3
                      </button>
                    </div>
                  </div>
                )
              ) : (
                <>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '12px',
                      marginBottom: '16px',
                    }}
                  >
                    <div
                      style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '12px 14px',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '11px',
                          color: '#64748b',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          marginBottom: '4px',
                        }}
                      >
                        Liên hệ
                      </div>
                      <div
                        style={{
                          fontWeight: 600,
                          color: '#1e293b',
                          fontSize: '13px',
                        }}
                      >
                        {cvModalItem.email || '--'}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: '#64748b',
                          marginTop: '2px',
                        }}
                      >
                        {cvModalItem.phone || '--'}
                      </div>
                    </div>

                    <div
                      style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '12px 14px',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '11px',
                          color: '#64748b',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          marginBottom: '4px',
                        }}
                      >
                        Trạng thái & Kinh nghiệm
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                        }}
                      >
                        <span
                          className={`rs-cv-status-tag ${cvModalItem.status.toLowerCase()}`}
                        >
                          {cvModalItem.status_label}
                        </span>
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: '13px',
                            color: '#334155',
                          }}
                        >
                          {cvModalItem.experience_label}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Education */}
                  <div style={{ marginBottom: '16px' }}>
                    <div
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: '#475569',
                        textTransform: 'uppercase',
                        marginBottom: '6px',
                      }}
                    >
                      Học vấn
                    </div>
                    <div
                      style={{
                        fontSize: '13px',
                        color: '#1e293b',
                        fontWeight: 500,
                      }}
                    >
                      {cvModalItem.education ||
                        'Đại học chuyên ngành Công nghệ thông tin'}
                    </div>
                  </div>

                  {/* Skills */}
                  <div style={{ marginBottom: '16px' }}>
                    <div
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: '#475569',
                        textTransform: 'uppercase',
                        marginBottom: '6px',
                      }}
                    >
                      Kỹ năng trích xuất
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '6px',
                      }}
                    >
                      {(cvModalItem.skills || []).map((sk, idx) => (
                        <span
                          key={`${sk}-${idx}`}
                          className="rs-skill-pill"
                          style={{
                            fontSize: '11.5px',
                            padding: '3px 10px',
                          }}
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Summary */}
                  <div style={{ marginBottom: '16px' }}>
                    <div
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: '#475569',
                        textTransform: 'uppercase',
                        marginBottom: '6px',
                      }}
                    >
                      Tóm tắt năng lực
                    </div>
                    <div
                      style={{
                        fontSize: '13px',
                        color: '#334155',
                        lineHeight: 1.6,
                        background: '#fdfdfd',
                        border: '1px solid #f1f5f9',
                        padding: '12px',
                        borderRadius: '8px',
                      }}
                    >
                      {cvModalItem.summary ||
                        'Ứng viên có kinh nghiệm chuyên môn phù hợp với vị trí tuyển dụng.'}
                    </div>
                  </div>

                  {/* Attached File */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      padding: '10px 14px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                      }}
                    >
                      <span style={{ fontSize: '22px' }}>📄</span>
                      <div>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: '12.5px',
                            color: '#1e293b',
                          }}
                        >
                          {cvModalItem.file_name || 'CV_Candidate.pdf'}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Đã trích xuất thông tin tự động
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="rs-btn rs-btn-secondary"
                      style={{
                        fontSize: '12px',
                        padding: '6px 12px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        background: '#ffffff',
                      }}
                      onClick={() => handleSelectCvView('file')}
                    >
                      <span>👁️ Xem file gốc</span>
                    </button>
                  </div>
                </>
              )}
            </div>
            <div
              className="rs-modal-footer"
              style={{ justifyContent: 'space-between' }}
            >
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="rs-btn rs-btn-secondary"
                  onClick={handleCloseCvModal}
                >
                  Đóng
                </button>
                <button
                  type="button"
                  className="rs-btn rs-btn-secondary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                  disabled={loadingCvFile}
                  onClick={handleDownloadCv}
                >
                  {loadingCvFile ? 'Đang tải...' : '↓ Tải CV về máy'}
                </button>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="rs-btn-cv-reject"
                  onClick={() => {
                    const target = cvModalItem
                    handleCloseCvModal()
                    handleRejectCv(target)
                  }}
                >
                  Từ chối
                </button>
                <button
                  type="button"
                  className="rs-btn-cv-approve"
                  onClick={() => {
                    const target = cvModalItem
                    handleCloseCvModal()
                    handleApproveCv(target)
                  }}
                >
                  Duyệt hồ sơ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 1B: VIEW SESSION JD                                */}
      {/* ======================================================== */}
      {jdModalSession && (
        <div className="rs-modal-backdrop" onClick={handleCloseJdModal}>
          <div
            className="rs-modal-dialog"
            style={{ maxWidth: '820px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rs-modal-header">
              <div>
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: '#6366f1',
                    textTransform: 'uppercase',
                    marginBottom: '4px',
                  }}
                >
                  Mô tả công việc (Job Description)
                </div>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>
                    {jdModalData?.role ||
                      jdModalSession.jd_role ||
                      'Vị trí tuyển dụng'}
                  </span>
                  {(jdModalData?.level || jdModalSession.jd_level) && (
                    <span className="rs-card-level-tag">
                      {jdModalData?.level || jdModalSession.jd_level}
                    </span>
                  )}
                </h2>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#64748b',
                    marginTop: '4px',
                  }}
                >
                  Phiên tuyển dụng:{' '}
                  <code className="rs-card-code">
                    #{jdModalSession.intake_code || 'no-code'}
                  </code>{' '}
                  • Quản lý chuyên môn:{' '}
                  <strong>
                    {jdModalSession.hiring_manager_name || '--'}
                  </strong>
                </div>
              </div>
              <button
                type="button"
                className="rs-modal-close-btn"
                onClick={handleCloseJdModal}
              >
                &times;
              </button>
            </div>

            <div
              className="rs-modal-body"
              style={{ maxHeight: '78vh', overflowY: 'auto' }}
            >
              {/* 2-option View Switcher: Xem thông tin vs Xem file JD */}
              <div
                style={{
                  display: 'inline-flex',
                  background: '#f1f5f9',
                  padding: '4px',
                  borderRadius: '10px',
                  marginBottom: '18px',
                  gap: '4px',
                }}
                role="group"
                aria-label="Chế độ xem JD"
              >
                <button
                  type="button"
                  onClick={() => handleSelectJdView('info')}
                  style={{
                    padding: '7px 16px',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background:
                      jdModalView === 'info' ? '#ffffff' : 'transparent',
                    color: jdModalView === 'info' ? '#0f172a' : '#64748b',
                    boxShadow:
                      jdModalView === 'info'
                        ? '0 1px 2px rgba(15, 23, 42, 0.08)'
                        : 'none',
                    transition: 'all 0.15s',
                  }}
                >
                  Xem thông tin JD
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectJdView('file')}
                  style={{
                    padding: '7px 16px',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background:
                      jdModalView === 'file' ? '#ffffff' : 'transparent',
                    color: jdModalView === 'file' ? '#0f172a' : '#64748b',
                    boxShadow:
                      jdModalView === 'file'
                        ? '0 1px 2px rgba(15, 23, 42, 0.08)'
                        : 'none',
                    transition: 'all 0.15s',
                  }}
                >
                  Xem file JD (PDF)
                </button>
              </div>

              {jdModalView === 'file' ? (
                loadingJdPdf ? (
                  <div
                    style={{
                      padding: '48px 20px',
                      textAlign: 'center',
                      color: '#64748b',
                      fontSize: '13.5px',
                    }}
                  >
                    ⏳ Đang tạo bản xem trước file PDF...
                  </div>
                ) : jdPdfUrl ? (
                  <div>
                    <iframe
                      title="Bản JD PDF hoàn thiện"
                      src={`${jdPdfUrl}#toolbar=0&navpanes=0&view=FitH`}
                      style={{
                        width: '100%',
                        height: '62vh',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        background: '#f8fafc',
                      }}
                    />
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '36px 20px',
                      textAlign: 'center',
                      color: '#64748b',
                      fontSize: '13.5px',
                    }}
                  >
                    Không thể hiển thị bản xem trước PDF. Bạn có thể chuyển sang
                    tab &ldquo;Xem thông tin JD&rdquo;.
                  </div>
                )
              ) : loadingJdModal ? (
                <div
                  style={{
                    padding: '36px 20px',
                    textAlign: 'center',
                    color: '#64748b',
                    fontSize: '13.5px',
                  }}
                >
                  ⏳ Đang tải nội dung mô tả công việc (JD)...
                </div>
              ) : (
                <>
                  {/* Quick Facts Grid */}
                  <div
                    className="rs-detail-grid"
                    style={{ marginBottom: '20px' }}
                  >
                    <div className="rs-detail-item">
                      <div className="rs-detail-label">Kinh nghiệm tối thiểu</div>
                      <div className="rs-detail-val">
                        {jdModalData?.min_experience_months != null
                          ? `${jdModalData.min_experience_months} tháng`
                          : 'Không yêu cầu cụ thể'}
                      </div>
                    </div>
                    <div className="rs-detail-item">
                      <div className="rs-detail-label">Loại hình công việc</div>
                      <div className="rs-detail-val">
                        {jdModalData?.employment_type === 'FULL_TIME'
                          ? 'Toàn thời gian'
                          : jdModalData?.employment_type === 'PART_TIME'
                            ? 'Bán thời gian'
                            : jdModalData?.employment_type === 'INTERNSHIP'
                              ? 'Thực tập'
                              : jdModalData?.employment_type === 'CONTRACT'
                                ? 'Hợp đồng'
                                : jdModalData?.employment_type === 'FREELANCE'
                                  ? 'Cộng tác tự do'
                                  : jdModalData?.employment_type || '--'}
                      </div>
                    </div>
                    <div className="rs-detail-item">
                      <div className="rs-detail-label">Hình thức làm việc</div>
                      <div className="rs-detail-val">
                        {jdModalData?.work_mode === 'ONSITE'
                          ? 'Tại văn phòng (Onsite)'
                          : jdModalData?.work_mode === 'HYBRID'
                            ? 'Kết hợp (Hybrid)'
                            : jdModalData?.work_mode === 'REMOTE'
                              ? 'Từ xa (Remote)'
                              : jdModalData?.work_mode || '--'}
                      </div>
                    </div>
                    <div className="rs-detail-item">
                      <div className="rs-detail-label">Địa điểm làm việc</div>
                      <div className="rs-detail-val">
                        {jdModalData?.work_location || 'Theo sắp xếp công ty'}
                      </div>
                    </div>
                  </div>

                  {/* 1. Description */}
                  <div style={{ marginBottom: '18px' }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: '#334155',
                        textTransform: 'uppercase',
                        marginBottom: '6px',
                      }}
                    >
                      1. Nhiệm vụ & Trách nhiệm
                    </div>
                    <div
                      style={{
                        fontSize: '13.5px',
                        color: '#1e293b',
                        lineHeight: 1.65,
                        whiteSpace: 'pre-line',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '12px 14px',
                      }}
                    >
                      {jdModalData?.description || 'Chưa cập nhật mô tả công việc.'}
                    </div>
                  </div>

                  {/* 2. Skills */}
                  <div style={{ marginBottom: '18px' }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: '#334155',
                        textTransform: 'uppercase',
                        marginBottom: '8px',
                      }}
                    >
                      2. Kỹ năng chuyên môn cần có
                    </div>
                    <div
                      style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}
                    >
                      {(
                        jdModalData?.skills ||
                        jdModalSession.jd_skills ||
                        []
                      ).map((sk, idx) => (
                        <span
                          key={`${sk}-${idx}`}
                          className="rs-skill-pill"
                          style={{ fontSize: '12px', padding: '4px 10px' }}
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 3. Required Experience */}
                  <div style={{ marginBottom: '18px' }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: '#334155',
                        textTransform: 'uppercase',
                        marginBottom: '6px',
                      }}
                    >
                      3. Yêu cầu kinh nghiệm
                    </div>
                    <div
                      style={{
                        fontSize: '13.5px',
                        color: '#1e293b',
                        lineHeight: 1.65,
                        whiteSpace: 'pre-line',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '12px 14px',
                      }}
                    >
                      {jdModalData?.required_experience ||
                        'Chưa cập nhật yêu cầu kinh nghiệm.'}
                    </div>
                  </div>

                  {/* 4. Benefits */}
                  {jdModalData?.benefits && (
                    <div style={{ marginBottom: '18px' }}>
                      <div
                        style={{
                          fontSize: '12px',
                          fontWeight: 700,
                          color: '#334155',
                          textTransform: 'uppercase',
                          marginBottom: '6px',
                        }}
                      >
                        4. Quyền lợi & Đãi ngộ
                      </div>
                      <div
                        style={{
                          fontSize: '13.5px',
                          color: '#1e293b',
                          lineHeight: 1.65,
                          whiteSpace: 'pre-line',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          padding: '12px 14px',
                        }}
                      >
                        {jdModalData.benefits}
                      </div>
                    </div>
                  )}

                  {/* 5. Contact & Application Instructions */}
                  {(jdModalData?.contact_email ||
                    jdModalData?.contact_phone ||
                    jdModalData?.application_instructions) && (
                    <div>
                      <div
                        style={{
                          fontSize: '12px',
                          fontWeight: 700,
                          color: '#334155',
                          textTransform: 'uppercase',
                          marginBottom: '6px',
                        }}
                      >
                        5. Liên hệ & Hướng dẫn ứng tuyển
                      </div>
                      <div
                        style={{
                          fontSize: '13px',
                          color: '#334155',
                          lineHeight: 1.6,
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          padding: '12px 14px',
                        }}
                      >
                        {jdModalData.contact_email && (
                          <div>
                            <strong>Email nhận hồ sơ:</strong>{' '}
                            {jdModalData.contact_email}
                          </div>
                        )}
                        {jdModalData.contact_phone && (
                          <div>
                            <strong>Điện thoại liên hệ:</strong>{' '}
                            {jdModalData.contact_phone}
                          </div>
                        )}
                        {jdModalData.application_instructions && (
                          <div
                            style={{
                              marginTop: '6px',
                              whiteSpace: 'pre-line',
                            }}
                          >
                            {jdModalData.application_instructions}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div
              className="rs-modal-footer"
              style={{ justifyContent: 'space-between' }}
            >
              <button
                type="button"
                className="rs-btn rs-btn-primary"
                disabled={loadingJdPdf}
                onClick={handleDownloadJdPdf}
              >
                {loadingJdPdf ? 'Đang tạo PDF...' : '↓ Xuất PDF'}
              </button>
              <button
                type="button"
                className="rs-btn rs-btn-secondary"
                onClick={handleCloseJdModal}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: SESSION DETAIL                                  */}
      {/* ======================================================== */}
      {detailModalSession && (
        <div
          className="rs-modal-backdrop"
          onClick={() => setDetailModalSession(null)}
        >
          <div
            className="rs-modal-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rs-modal-header">
              <div>
                <h2>Chi tiết phiên tuyển dụng</h2>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#64748b',
                    marginTop: '2px',
                  }}
                >
                  Mã: {detailModalSession.intake_code || '--'}
                </div>
              </div>
              <button
                type="button"
                className="rs-modal-close-btn"
                onClick={() => setDetailModalSession(null)}
              >
                &times;
              </button>
            </div>
            <div className="rs-modal-body">
              <div className="rs-detail-grid">
                <div className="rs-detail-item full-width">
                  <div className="rs-detail-label">Vị trí & Cấp bậc</div>
                  <div className="rs-detail-val">
                    {detailModalSession.jd_role}{' '}
                    {detailModalSession.jd_level
                      ? `(${detailModalSession.jd_level})`
                      : ''}
                  </div>
                </div>

                <div className="rs-detail-item">
                  <div className="rs-detail-label">
                    Mã tiếp nhận CV (Intake Code)
                  </div>
                  <div className="rs-detail-val mono">
                    {detailModalSession.intake_code || '--'}
                  </div>
                </div>

                <div className="rs-detail-item">
                  <div className="rs-detail-label">Trạng thái</div>
                  <div>
                    {detailModalSession.status === 'OPEN' ? (
                      <span className="rs-status-badge-dot open">
                        <span className="dot" /> Đang mở
                      </span>
                    ) : (
                      <span className="rs-status-badge-dot closed">
                        <span className="dot" /> Đã kết thúc
                      </span>
                    )}
                  </div>
                </div>

                <div className="rs-detail-item">
                  <div className="rs-detail-label">HR Phụ trách tuyển dụng</div>
                  <div className="rs-detail-val">
                    {detailModalSession.assigned_hr_name || 'Chưa phân công'}
                  </div>
                </div>

                <div className="rs-detail-item">
                  <div className="rs-detail-label">Tiến độ tuyển dụng</div>
                  <div className="rs-detail-val">
                    {detailModalSession.hired_count || 0}/
                    {detailModalSession.headcount} đã tuyển
                  </div>
                </div>

                <div className="rs-detail-item">
                  <div className="rs-detail-label">Hạn nộp hồ sơ</div>
                  <div className="rs-detail-val">
                    {formatDate(detailModalSession.application_deadline)}
                  </div>
                </div>

                <div className="rs-detail-item">
                  <div className="rs-detail-label">Hạn cam kết SLA</div>
                  <div className="rs-detail-val">
                    {formatDate(detailModalSession.sla_due_at)}
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: '#f8fafc',
                  border: '1px dashed #cbd5e1',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  fontSize: '12px',
                  color: '#475569',
                }}
              >
                Ứng viên gửi email ứng tuyển với tiêu đề có mã{' '}
                <code
                  style={{
                    background: 'white',
                    border: '1px solid #cbd5e1',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontWeight: 600,
                    color: '#4338ca',
                  }}
                >
                  [{detailModalSession.intake_code || 'intake-code'}]
                </code>{' '}
                sẽ được tự động phân loại vào phiên này.
              </div>
            </div>
            <div className="rs-modal-footer">
              <button
                type="button"
                className="rs-btn rs-btn-secondary"
                onClick={() => setDetailModalSession(null)}
              >
                Đóng
              </button>
              {detailModalSession.intake_code && (
                <button
                  type="button"
                  className="rs-btn rs-btn-primary"
                  onClick={() => copyText(detailModalSession.intake_code!)}
                >
                  <span>📋</span> Sao chép mã Intake Code
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: CREATE NEW SESSION (HR MANAGER)                 */}
      {/* ======================================================== */}
      {createModalOpen && (
        <div
          className="rs-modal-backdrop"
          onClick={() => setCreateModalOpen(false)}
        >
          <div
            className="rs-modal-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rs-modal-header">
              <div>
                <h2>Mở phiên tuyển dụng mới</h2>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#64748b',
                    marginTop: '2px',
                  }}
                >
                  Tạo đợt tuyển dụng từ bản JD đã duyệt (APPROVED / COMPLETED)
                </div>
              </div>
              <button
                type="button"
                className="rs-modal-close-btn"
                onClick={() => setCreateModalOpen(false)}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleCreateSession}>
              <div className="rs-modal-body">
                <div className="rs-form-group">
                  <label className="rs-form-label">
                    Chọn Job Description đã được duyệt{' '}
                    <span className="req">*</span>
                  </label>
                  <select
                    className="rs-form-control"
                    required
                    value={createJdId}
                    onChange={(e) => handleSelectCreateJd(e.target.value)}
                  >
                    <option value="">
                      -- Chọn bản JD cần mở đợt tuyển dụng --
                    </option>
                    {options.jds.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.role} {j.level ? `(${j.level})` : ''} - [{j.status}]
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rs-form-row-2">
                  <div className="rs-form-group">
                    <label className="rs-form-label">
                      Mã tiếp nhận CV (Intake Code){' '}
                      <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="rs-form-control"
                      placeholder="VD: flutter-mobile-q4"
                      required
                      value={createIntakeCode}
                      onChange={(e) => setCreateIntakeCode(e.target.value)}
                      style={{ fontFamily: "'JetBrains Mono', monospace" }}
                    />
                  </div>
                  <div className="rs-form-group">
                    <label className="rs-form-label">
                      Chỉ tiêu tuyển (Headcount) <span className="req">*</span>
                    </label>
                    <input
                      type="number"
                      className="rs-form-control"
                      min={1}
                      required
                      value={createHeadcount}
                      onChange={(e) =>
                        setCreateHeadcount(Number(e.target.value) || 1)
                      }
                    />
                  </div>
                </div>

                <div className="rs-form-group">
                  <label className="rs-form-label">
                    Phân công HR phụ trách phiên
                  </label>
                  <select
                    className="rs-form-control"
                    value={createAssignedHrId}
                    onChange={(e) => setCreateAssignedHrId(e.target.value)}
                  >
                    <option value="">-- Chưa phân công (Gán sau) --</option>
                    {options.hrs.map((hr) => (
                      <option key={hr.id} value={hr.id}>
                        {hr.fullname} ({hr.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rs-form-row-2">
                  <div className="rs-form-group">
                    <label className="rs-form-label">
                      Hạn nhận hồ sơ ứng tuyển
                    </label>
                    <input
                      type="date"
                      className="rs-form-control"
                      value={createDeadline}
                      onChange={(e) => setCreateDeadline(e.target.value)}
                    />
                  </div>
                  <div className="rs-form-group">
                    <label className="rs-form-label">
                      Cam kết SLA hoàn thành
                    </label>
                    <input
                      type="date"
                      className="rs-form-control"
                      value={createSla}
                      onChange={(e) => setCreateSla(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="rs-modal-footer">
                <button
                  type="button"
                  className="rs-btn rs-btn-secondary"
                  onClick={() => setCreateModalOpen(false)}
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="rs-btn rs-btn-primary"
                  disabled={creatingSession}
                >
                  {creatingSession ? 'Đang tạo...' : 'Xác nhận tạo phiên'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload CV Modal */}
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

