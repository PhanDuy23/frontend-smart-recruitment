import SessionApplicationInfo from './SessionApplicationInfo'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useSearch, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  recruitmentSessionsApi,
  type RecruitmentSession,
  type SessionCvItem,
  type SessionFormOptions,
} from '@/infrastructure/services/recruitmentSessionsApi'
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
  const { sessionId: linkedId } = useSearch({ strict: false }) as {
    sessionId?: string
  }
  const navigate = useNavigate()
  const linked = useQuery({
    queryKey: ['recruitment-session', linkedId],
    queryFn: ({ signal }) => recruitmentSessionsApi.detail(linkedId!, signal),
    enabled: !!linkedId,
    retry: false,
  })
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
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    linkedId || null,
  )
  useEffect(() => {
    setActiveSessionId(linkedId || null)
  }, [linkedId])
  const activeSession = useMemo(
    () =>
      sessions.find((s) => s.id === activeSessionId) ||
      (linked.data?.id === activeSessionId ? linked.data : null),
    [sessions, activeSessionId, linked.data],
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
  const [cvModalItem, setCvModalItem] = useState<SessionCvItem | null>(null)
  const [sourceUrl, setSourceUrl] = useState('')
  const [sourceError, setSourceError] = useState('')
  useEffect(() => {
    setSourceUrl('')
    setSourceError('')
    if (!cvModalItem || !activeSessionId) return
    const controller = new AbortController()
    let url = ''
    void recruitmentSessionsApi
      .sourceFile(activeSessionId, cvModalItem.id, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return
        url = URL.createObjectURL(blob)
        setSourceUrl(url)
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setSourceError('Không tải được file gốc. Đóng và mở lại để thử lại.')
      })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [activeSessionId, cvModalItem])
  const [createModalOpen, setCreateModalOpen] = useState(false)

  // Create Session Form State
  const [createJdId, setCreateJdId] = useState('')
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
    if (linkedId)
      void navigate({ to: '/recruitment-sessions', search: {}, replace: true })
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

  const canReview =
    isHr &&
    String(activeSession?.assigned_hr_id) === String(user?.id) &&
    activeSession?.status === 'OPEN'

  const handleApproveCv = async (cv: SessionCvItem) => {
    if (!canReview || cv.status !== 'PENDING') return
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
    if (!canReview || cv.status !== 'PENDING') return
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
    setCreateHeadcount(1)
    setCreateAssignedHrId('')
    setCreateDeadline('2026-12-15')
    setCreateSla('2026-12-30')
    setCreateModalOpen(true)
  }

  const handleSelectCreateJd = (jdId: string) => {
    setCreateJdId(jdId)
  }

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!createJdId) return
    setCreatingSession(true)
    try {
      const created = await recruitmentSessionsApi.create({
        jd_id: createJdId,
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
      showToast(err?.error?.message || 'Không thể tạo phiên tuyển dụng mới.')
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
      {linkedId && !activeSession && (
        <div
          className="ws-panel ws-empty"
          role={linked.error ? 'alert' : 'status'}
        >
          {linked.error ? (
            <>
              <h2>Không tải được phiên tuyển dụng</h2>
              <p>Phiên không tồn tại hoặc bạn không có quyền xem.</p>
              <button
                type="button"
                className="ws-button secondary"
                onClick={() => void linked.refetch()}
              >
                Thử lại
              </button>
              <button
                type="button"
                className="ws-text-link"
                onClick={handleBackToSessions}
              >
                Về danh sách
              </button>
            </>
          ) : (
            <p>Đang mở phiên tuyển dụng...</p>
          )}
        </div>
      )}
      {/* ======================================================== */}
      {/* VIEW 1: SESSION LIST (CARD GRID)                         */}
      {/* ======================================================== */}
      {!activeSession && !linkedId && (
        <section>
          <div className="rs-page-heading">
            <div>
              <h1>Phiên tuyển dụng</h1>
              <p className="rs-subtitle">
                {isHr
                  ? 'Các phiên được phân công và hồ sơ cần xử lý.'
                  : 'Theo dõi các đợt tuyển, người phụ trách và hồ sơ ứng viên.'}
              </p>
            </div>
          </div>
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
                  placeholder="Tìm vị trí hoặc mã tiếp nhận..."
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
                <option value="OPEN">Đang mở</option>
                <option value="CLOSED">Đã đóng</option>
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
              <span style={{ fontSize: '14px', color: '#64748b' }}>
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
                fontSize: '14px',
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Session Cards Grid */}
          <div className="rs-cards-grid">
            {loadingSessions ? (
              <div className="rs-empty-state">
                <h3>Đang tải danh sách phiên tuyển dụng...</h3>
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="rs-empty-state">
                <h3>Không tìm thấy phiên tuyển dụng nào</h3>
                <p>Thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc.</p>
              </div>
            ) : (
              filteredSessions.map((s) => {
                const hrInitial = getHrInitial(s.assigned_hr_name)
                const skills = s.jd_skills || []
                const visibleSkills = skills.slice(0, 4)
                const remainingCount = skills.length > 4 ? skills.length - 4 : 0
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
                      {/* Top Header: Title + Level right next to Title + Status Badge */}
                      <div className="rs-card-top-row">
                        <div className="rs-card-title-group">
                          <h3 className="rs-card-title">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation()
                                handleOpenSessionCvs(s.id)
                              }}
                            >
                              {s.jd_role || 'Vị trí tuyển dụng'}
                            </button>
                          </h3>
                          {s.jd_level ? (
                            <span className="rs-card-level-tag">
                              {s.jd_level}
                            </span>
                          ) : (
                            <span className="rs-card-level-tag unranked">
                              Chưa phân cấp
                            </span>
                          )}
                        </div>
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

                      {/* Subtitle: Intake Code & Deadline */}
                      <div className="rs-card-subtitle">
                        <span className="rs-card-code">
                          #{s.intake_code || 'no-code'}
                        </span>
                        <span style={{ fontSize: '14px' }}>
                          Hạn: {formatDate(s.application_deadline)}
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

                      {/* Skill Pills */}
                      <div className="rs-card-skills-row">
                        {visibleSkills.length > 0 ? (
                          <>
                            {visibleSkills.map((sk, idx) => (
                              <span
                                key={`${sk}-${idx}`}
                                className="rs-skill-pill"
                              >
                                {sk}
                              </span>
                            ))}
                            {remainingCount > 0 && (
                              <span className="rs-skill-pill more">
                                +{remainingCount}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="rs-no-skills">Chưa có kỹ năng</span>
                        )}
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
                            <span style={{ fontSize: '14px', fontWeight: 500 }}>
                              {s.assigned_hr_name}
                            </span>
                          </>
                        ) : (
                          <span
                            style={{
                              fontSize: '14px',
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
              <button
                type="button"
                className="rs-back-btn"
                onClick={handleBackToSessions}
              >
                <span>&larr;</span> Quay lại danh sách phiên
              </button>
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

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="rs-btn rs-btn-secondary"
                onClick={() => setDetailModalSession(activeSession)}
              >
                Xem thông tin phiên
              </button>
            </div>
          </div>

          {/* Table Panel of CVs inside this Session */}
          <SessionApplicationInfo
            key={activeSession.id}
            session={activeSession}
          />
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
              </div>

              <div style={{ fontSize: '14px', color: '#64748b' }}>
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
                    <th>Trạng thái</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingCvs ? (
                    <tr>
                      <td colSpan={5}>
                        <div className="rs-empty-state">
                          <h3>Đang tải danh sách hồ sơ ứng tuyển...</h3>
                        </div>
                      </td>
                    </tr>
                  ) : filteredCvs.length === 0 ? (
                    <tr>
                      <td colSpan={5}>
                        <div className="rs-empty-state">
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
                            <span style={{ fontWeight: 600, color: '#334155' }}>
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
                                    fontSize: '14px',
                                    padding: '2px 8px',
                                  }}
                                >
                                  {sk}
                                </span>
                              ))}
                              {(cv.skills || []).length > 3 && (
                                <span
                                  className="rs-skill-pill more"
                                  style={{ fontSize: '14px' }}
                                >
                                  +{cv.skills.length - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            <span className={`rs-cv-status-tag ${statusCls}`}>
                              {cv.status_label}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '8px' }}>
                              <button
                                type="button"
                                className="rs-btn-cv-view"
                                onClick={() => setCvModalItem(cv)}
                                title="Xem chi tiết CV"
                              >
                                Xem CV
                              </button>
                              {canReview && cv.status === 'PENDING' && (
                                <>
                                  <button
                                    type="button"
                                    className="rs-btn-cv-approve"
                                    disabled={
                                      isBusy ||
                                      !canReview ||
                                      cv.status !== 'PENDING'
                                    }
                                    onClick={() => handleApproveCv(cv)}
                                    title="Duyệt hồ sơ này"
                                  >
                                    Tiếp nhận
                                  </button>
                                  <button
                                    type="button"
                                    className="rs-btn-cv-reject"
                                    disabled={
                                      isBusy ||
                                      !canReview ||
                                      cv.status !== 'PENDING'
                                    }
                                    onClick={() => handleRejectCv(cv)}
                                    title="Từ chối hồ sơ này"
                                  >
                                    Từ chối
                                  </button>
                                </>
                              )}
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
            </div>
          </div>
        </section>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: VIEW CV DETAIL                                  */}
      {/* ======================================================== */}
      {cvModalItem && (
        <div className="rs-modal-backdrop" onClick={() => setCvModalItem(null)}>
          <div
            className="rs-modal-dialog"
            style={{ maxWidth: '620px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rs-modal-header">
              <div>
                <h2>{cvModalItem.full_name}</h2>
                <div
                  style={{
                    fontSize: '14px',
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
                onClick={() => setCvModalItem(null)}
              >
                &times;
              </button>
            </div>
            <div
              className="rs-modal-body"
              style={{ maxHeight: '75vh', overflowY: 'auto' }}
            >
              <section style={{ marginBottom: 24 }} aria-label="File CV gốc">
                <h3>Hồ sơ ứng tuyển gốc</h3>
                {sourceError ? (
                  <p role="alert">{sourceError}</p>
                ) : !sourceUrl ? (
                  <p role="status">Đang tải file CV...</p>
                ) : (
                  <>
                    <a
                      className="ws-text-link"
                      href={sourceUrl}
                      download={cvModalItem.file_name}
                    >
                      Tải file CV
                    </a>
                    {cvModalItem.file_name?.toLowerCase().endsWith('.pdf') && (
                      <iframe
                        title="File CV gốc"
                        src={sourceUrl}
                        style={{
                          width: '100%',
                          height: 600,
                          border: '1px solid #e2e8f0',
                          marginTop: 12,
                        }}
                      />
                    )}
                  </>
                )}
              </section>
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
                      fontSize: '14px',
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
                      fontSize: '14px',
                    }}
                  >
                    {cvModalItem.email || '--'}
                  </div>
                  <div
                    style={{
                      fontSize: '14px',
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
                      fontSize: '14px',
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
                        fontSize: '14px',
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
                    fontSize: '14px',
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
                    fontSize: '14px',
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
                    fontSize: '14px',
                    fontWeight: 600,
                    color: '#475569',
                    textTransform: 'uppercase',
                    marginBottom: '6px',
                  }}
                >
                  Kỹ năng trích xuất
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {(cvModalItem.skills || []).map((sk, idx) => (
                    <span
                      key={`${sk}-${idx}`}
                      className="rs-skill-pill"
                      style={{ fontSize: '14px', padding: '3px 10px' }}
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
                    fontSize: '14px',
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
                    fontSize: '14px',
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
                  <div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: '14px',
                        color: '#1e293b',
                      }}
                    >
                      {cvModalItem.file_name || 'CV_Candidate.pdf'}
                    </div>
                    <div style={{ fontSize: '14px', color: '#64748b' }}>
                      File gốc được lưu từ email ứng tuyển
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div
              className="rs-modal-footer"
              style={{ justifyContent: 'space-between' }}
            >
              <button
                type="button"
                className="rs-btn rs-btn-secondary"
                onClick={() => setCvModalItem(null)}
              >
                Đóng
              </button>
              {canReview && cvModalItem.status === 'PENDING' && (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="rs-btn-cv-reject"
                    onClick={() => {
                      const target = cvModalItem
                      setCvModalItem(null)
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
                      setCvModalItem(null)
                      handleApproveCv(target)
                    }}
                  >
                    Tiếp nhận CV
                  </button>
                </div>
              )}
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
          <div className="rs-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="rs-modal-header">
              <div>
                <h2>Chi tiết phiên tuyển dụng</h2>
                <div
                  style={{
                    fontSize: '14px',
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
              <SessionApplicationInfo
                key={detailModalSession.id}
                session={detailModalSession}
              />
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
                  <div className="rs-detail-label">Mã tiếp nhận CV</div>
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
                  Sao chép mã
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
          <div className="rs-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="rs-modal-header">
              <div>
                <h2>Mở phiên tuyển dụng mới</h2>
                <div
                  style={{
                    fontSize: '14px',
                    color: '#64748b',
                    marginTop: '2px',
                  }}
                >
                  Chọn JD và thông tin tiếp nhận hồ sơ.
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
                    JD đã hoàn thiện <span className="req">*</span>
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
                    <label className="rs-form-label">Email nhận CV</label>
                    <p>
                      Hệ thống tự sinh địa chỉ riêng sau khi mở phiên. Không cần
                      nhập mã hoặc tạo Gmail mới.
                    </p>
                  </div>
                  <div className="rs-form-group">
                    <label className="rs-form-label">
                      Số lượng cần tuyển <span className="req">*</span>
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
