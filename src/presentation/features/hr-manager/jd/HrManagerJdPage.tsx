import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import {
  hrManagerJdApi,
  type RecruitmentInfo,
} from '@/infrastructure/services/hrManagerJdApi'
import { hmJdError } from '@/infrastructure/services/hmJdApi'
import { recruitmentSessionsApi } from '@/infrastructure/services/recruitmentSessionsApi'
import type { HmJd } from '@/domain/models/HmJd'
import JdDocument from '@/presentation/features/hiring-manager/jd/JdDocument'
import ExportJdPdfButton from '@/presentation/features/hiring-manager/jd/ExportJdPdfButton'
import '@/presentation/features/hiring-manager/jd/jd.css'
import './jd-manager.css'
import JdSessionsPanel from './JdSessionsPanel'

type EditorTab = 'form' | 'preview' | 'history' | 'sessions'
const jdStateLabels: Record<string, string> = {
  PENDING_COMPLETION: 'Chờ bổ sung',
  COMPLETED: 'Đã hoàn thiện',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  REQUESTED_CHANGES: 'Yêu cầu chỉnh sửa',
}

const date = (s: string) =>
  new Date(s).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  })
const labels: Record<string, string> = {
  benefits: 'Quyền lợi & đãi ngộ',
  employment_type: 'Loại hình công việc',
  work_mode: 'Hình thức làm việc',
  work_location: 'Địa điểm',
  contact_email: 'Email liên hệ',
  contact_phone: 'Số điện thoại',
  application_instructions: 'Hướng dẫn ứng tuyển',
}
const valueLabels: Record<string, string> = {
  FULL_TIME: 'Toàn thời gian',
  PART_TIME: 'Bán thời gian',
  INTERNSHIP: 'Thực tập',
  CONTRACT: 'Hợp đồng',
  FREELANCE: 'Cộng tác tự do',
  ONSITE: 'Tại văn phòng',
  HYBRID: 'Kết hợp',
  REMOTE: 'Từ xa',
}
export default function HrManagerJdPage() {
  const { user } = useAuth()
  if (user?.role?.name?.toLowerCase() !== 'hr_manager')
    return (
      <main className="ws-page">
        <div className="ws-panel ws-empty">
          <h2>Chức năng dành cho HR Manager</h2>
        </div>
      </main>
    )
  return <ManagerWorkspace />
}
function ManagerWorkspace() {
  const [status, setStatus] = useState<'' | 'PENDING_COMPLETION' | 'COMPLETED'>(
    '',
  )
  const [search, setSearch] = useState('')
  const [draftSearch, setDraftSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string | null>(null)
  const [selectedTab, setSelectedTab] = useState<EditorTab>('form')
  const list = useQuery({
    queryKey: ['hrm-jds', { status, search, page }],
    queryFn: ({ signal }) =>
      hrManagerJdApi.list(
        { page, page_size: 20, search, ...(status ? { status } : {}) },
        signal,
      ),
    retry: false,
  })
  const jdIds = list.data?.items.map((jd) => jd.id) || []
  const summaries = useQuery({
    queryKey: ['jd-session-summary', jdIds],
    queryFn: ({ signal }) => hrManagerJdApi.sessionSummaries(jdIds, signal),
    enabled: jdIds.length > 0,
    retry: false,
  })
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(draftSearch.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [draftSearch])
  useEffect(() => {
    if (list.data && !list.data.items.length && page > 1) setPage((p) => p - 1)
  }, [list.data, page])
  return (
    <main className="ws-page hm-jd-page">
      <div className="ws-page-heading">
        <div>
          <h1>Yêu cầu & JD</h1>
          <p>
            Bổ sung thông tin và mở phiên tuyển dụng cho JD từ Hiring Manager.
          </p>
        </div>
        <button
          className="ws-button secondary"
          disabled={list.isFetching}
          onClick={() => {
            void list.refetch()
            void summaries.refetch()
          }}
        >
          ↻ Làm mới
        </button>
      </div>

      <section className="ws-panel jd-list">
        <div className="ws-table-toolbar">
          <label className="ws-search">
            ⌕
            <input
              aria-label="Tìm JD đã gửi"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Tìm vị trí hoặc nội dung JD..."
            />
          </label>
          <select
            aria-label="Trạng thái hoàn thiện"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as typeof status)
              setPage(1)
            }}
          >
            <option value="">Tất cả JD đã gửi</option>
            <option value="PENDING_COMPLETION">Chờ bổ sung</option>
            <option value="COMPLETED">Đã hoàn thiện</option>
          </select>
          <span>{list.data?.total ?? '—'} JD</span>
        </div>
        {list.isLoading ? (
          <div className="ws-empty" role="status">
            Đang tải JD...
          </div>
        ) : list.error ? (
          <div className="ws-empty" role="alert">
            <h2>Không tải được danh sách</h2>
            <p>{hmJdError(list.error)}</p>
            <button
              className="ws-button secondary"
              onClick={() => void list.refetch()}
            >
              Thử lại
            </button>
          </div>
        ) : !list.data?.items.length ? (
          <div className="ws-empty">
            <span>▤</span>
            <h2>Chưa có JD phù hợp</h2>
            <p>
              JD sẽ xuất hiện khi HM gửi. Thử đổi từ khóa hoặc trạng thái để xem
              thêm.
            </p>
          </div>
        ) : (
          <>
            <div className="ws-table-scroll">
              <table className="ws-table jd-table hrm-jd-table">
                <thead>
                  <tr>
                    <th>Vị trí tuyển dụng</th>
                    <th>Cấp bậc</th>
                    <th>Trạng thái</th>
                    <th>Phiên tuyển dụng</th>
                    <th>HR phụ trách</th>
                    <th>Cập nhật</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((jd) => (
                    <tr key={jd.id}>
                      <td>
                        <button
                          className="jd-title-link"
                          onClick={() => {
                            setSelectedTab('form')
                            setSelected(jd.id)
                          }}
                        >
                          {jd.role}
                        </button>
                        <small>
                          {jd.skills?.length
                            ? jd.skills.slice(0, 3).join(' · ')
                            : '—'}
                        </small>
                      </td>
                      <td>{jd.level}</td>
                      <td>
                        <span
                          className={`jd-status ${jd.status === 'PENDING_COMPLETION' ? 'sent' : 'completed'}`}
                        >
                          {jdStateLabels[jd.status] || jd.status}
                        </span>
                      </td>
                      <td>
                        {summaries.isLoading ? (
                          <small>Đang tải...</small>
                        ) : summaries.error ? (
                          <button
                            className="ws-text-link"
                            onClick={() => void summaries.refetch()}
                          >
                            Tải lại phiên
                          </button>
                        ) : (
                          (() => {
                            const summary = summaries.data?.find(
                              (item) => item.jd_id === jd.id,
                            )
                            return summary?.session ? (
                              <>
                                <button
                                  className="ws-text-link"
                                  onClick={() => {
                                    setSelectedTab('sessions')
                                    setSelected(jd.id)
                                  }}
                                >
                                  {summary.session.intake_code || 'Xem phiên'}
                                </button>
                                <small>
                                  {summary.session.status === 'OPEN'
                                    ? 'Đang mở'
                                    : 'Đã đóng'}{' '}
                                  · {summary.total} đợt tuyển
                                </small>
                              </>
                            ) : (
                              <small>Chưa mở phiên</small>
                            )
                          })()
                        )}
                      </td>
                      <td>
                        {summaries.data?.find((item) => item.jd_id === jd.id)
                          ?.session?.assigned_hr_email ||
                          summaries.data?.find((item) => item.jd_id === jd.id)
                            ?.session?.assigned_hr_name ||
                          '—'}
                      </td>
                      <td>{date(jd.updated_at)}</td>
                      <td>
                        <button
                          className="ws-text-link"
                          onClick={() => {
                            setSelectedTab('form')
                            setSelected(jd.id)
                          }}
                        >
                          {jd.status === 'PENDING_COMPLETION'
                            ? 'Bổ sung thông tin ↗'
                            : 'Xem JD ↗'}
                        </button>
                        {summaries.isSuccess && (
                          <button
                            className="ws-text-link jd-session-shortcut"
                            onClick={() => {
                              setSelectedTab('sessions')
                              setSelected(jd.id)
                            }}
                          >
                            {summaries.data.find((item) => item.jd_id === jd.id)
                              ?.session?.status === 'OPEN'
                              ? 'Xem phiên'
                              : summaries.data.find(
                                    (item) => item.jd_id === jd.id,
                                  )?.total
                                ? 'Lịch sử phiên'
                                : ['COMPLETED', 'APPROVED'].includes(jd.status)
                                  ? 'Mở phiên'
                                  : 'Phiên tuyển dụng'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="jd-pagination">
              <span>
                Trang {page} / {Math.max(1, Math.ceil(list.data.total / 20))}
              </span>
              <button
                disabled={page === 1 || list.isFetching}
                onClick={() => setPage((p) => p - 1)}
              >
                ← Trước
              </button>
              <button
                disabled={page * 20 >= list.data.total || list.isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau →
              </button>
            </footer>
          </>
        )}
      </section>

      {selected && (
        <ManagerDialog
          id={selected}
          initialTab={selectedTab}
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  )
}
function ManagerDialog({
  id,
  initialTab,
  onClose,
}: {
  id: string
  initialTab: EditorTab
  onClose: () => void
}) {
  const query = useQuery({
    queryKey: ['hrm-jd', id],
    queryFn: ({ signal }) => hrManagerJdApi.detail(id, signal),
    retry: false,
  })
  if (!query.data)
    return (
      <div className="jd-overlay">
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết JD"
          className="jd-dialog"
        >
          <header>
            <h2>Chi tiết JD</h2>
            <button autoFocus aria-label="Đóng JD" onClick={onClose}>
              ✕
            </button>
          </header>
          <div className="jd-dialog-content">
            {query.isLoading ? (
              <p role="status">Đang tải...</p>
            ) : (
              <div role="alert">
                <p>{hmJdError(query.error)}</p>
                <button
                  className="ws-button secondary"
                  onClick={() => void query.refetch()}
                >
                  Thử lại
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    )
  return (
    <ManagerEditor
      key={id}
      jd={query.data}
      initialTab={initialTab}
      onClose={onClose}
    />
  )
}
function ManagerEditor({
  jd,
  initialTab,
  onClose,
}: {
  jd: HmJd
  initialTab: EditorTab
  onClose: () => void
}) {
  const cache = useQueryClient()
  const panel = useRef<HTMLElement>(null)
  const editable = jd.status === 'PENDING_COMPLETION'
  const initial = {
    benefits: jd.benefits || '',
    employment_type: jd.employment_type || '',
    work_mode: jd.work_mode || '',
    work_location: jd.work_location || '',
    contact_email: jd.contact_email || '',
    contact_phone: jd.contact_phone || '',
    application_instructions: jd.application_instructions || '',
  }
  const [form, setForm] = useState(initial)
  const [tab, setTab] = useState<EditorTab>(
    initialTab === 'sessions' ? 'sessions' : editable ? 'form' : 'preview',
  )
  const [historyPage, setHistoryPage] = useState(1)
  const [localError, setLocalError] = useState('')
  const [assignedHrId, setAssignedHrId] = useState('')
  const [publishedCode, setPublishedCode] = useState<string | null>(null)
  const [deadline, setDeadline] = useState(() =>
    new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(new Date(Date.now() + 30 * 86400000))
      .replace(' ', 'T'),
  )
  const [configureSession, setConfigureSession] = useState(false)
  const summary = useQuery({
    queryKey: ['jd-session-summary', [jd.id]],
    queryFn: ({ signal }) => hrManagerJdApi.sessionSummaries([jd.id], signal),
    retry: false,
  })
  const hasOpen = summary.data?.[0]?.session?.status === 'OPEN'

  const dirty = JSON.stringify(form) !== JSON.stringify(initial)

  // Fetch HR list for "Phân công HR" dropdown
  const sessionOptions = useQuery({
    queryKey: ['rs-options'],
    queryFn: ({ signal }) => recruitmentSessionsApi.options(signal),
    retry: false,
  })

  const history = useQuery({
    queryKey: ['hrm-jd-history', jd.id, historyPage],
    queryFn: ({ signal }) => hrManagerJdApi.history(jd.id, historyPage, signal),
    enabled: tab === 'history',
    retry: false,
  })
  const saved = (updated: HmJd) => {
    setForm({
      benefits: updated.benefits || '',
      employment_type: updated.employment_type || '',
      work_mode: updated.work_mode || '',
      work_location: updated.work_location || '',
      contact_email: updated.contact_email || '',
      contact_phone: updated.contact_phone || '',
      application_instructions: updated.application_instructions || '',
    })
    cache.setQueryData(['hrm-jd', jd.id], updated)
    cache.setQueryData(['hm-jd', jd.id], updated)
    void cache.invalidateQueries({ queryKey: ['hrm-jds'] })
    void cache.invalidateQueries({ queryKey: ['hm-jds'] })
    void cache.invalidateQueries({ queryKey: ['hrm-jd-history', jd.id] })
  }
  const buildBody = (): RecruitmentInfo | null => {
    setLocalError('')
    if (
      form.contact_phone &&
      (!/^\+?[0-9 ().-]+$/.test(form.contact_phone.trim()) ||
        !/^\d{7,15}$/.test(form.contact_phone.replace(/\D/g, '')))
    ) {
      setLocalError('Số điện thoại phải có 7–15 chữ số.')
      return null
    }
    return Object.fromEntries(
      Object.entries(form).map(([k, v]) => [k, v.trim() || null]),
    ) as RecruitmentInfo
  }
  const save = useMutation({
    mutationFn: (body: RecruitmentInfo) => hrManagerJdApi.update(jd.id, body),
    retry: false,
    onSuccess: saved,
  })
  const complete = useMutation({
    mutationFn: async () => {
      if (dirty) {
        const body = buildBody()
        if (!body) throw new Error('Thông tin tuyển dụng chưa hợp lệ.')
        await hrManagerJdApi.update(jd.id, body)
      }
      return hrManagerJdApi.complete(jd.id)
    },
    retry: false,
    onSuccess: saved,
  })

  const publishSession = useMutation({
    mutationFn: async () => {
      if (!assignedHrId)
        throw new Error('Chọn email HR phụ trách trước khi mở phiên.')
      if (!summary.isSuccess || hasOpen)
        throw new Error(
          'JD đã có phiên đang mở hoặc chưa tải được trạng thái phiên.',
        )
      const expires = new Date(deadline + ':00+07:00')
      if (
        !Number.isFinite(expires.getTime()) ||
        expires.getTime() <= Date.now()
      )
        throw new Error('Hạn nhận CV phải ở tương lai (giờ Việt Nam).')
      // 1. If JD is still PENDING_COMPLETION, save & complete it first
      if (editable) {
        const body = buildBody()
        if (!body) throw new Error('Thông tin tuyển dụng chưa hợp lệ.')
        await hrManagerJdApi.update(jd.id, body)
        const completedJd = await hrManagerJdApi.complete(jd.id)
        saved(completedJd)
      }
      // 2. Create recruitment session with selected HR
      const now = Date.now()
      const sla = new Date(now + 45 * 24 * 60 * 60 * 1000).toISOString()

      return recruitmentSessionsApi.create({
        jd_id: jd.id,
        assigned_hr_id: assignedHrId || null,
        headcount: 1,
        application_deadline: expires.toISOString(),
        sla_due_at: sla,
      })
    },
    retry: false,
    onSuccess: async (createdSession) => {
      setPublishedCode(createdSession.intake_code || createdSession.id)
      setTab('sessions')
      setConfigureSession(false)
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['jd-session-summary'] }),
        cache.invalidateQueries({ queryKey: ['jd-sessions', jd.id] }),
      ])
      void cache.invalidateQueries({ queryKey: ['rs-options'] })
    },
    onError: () => {
      void cache.invalidateQueries({ queryKey: ['jd-session-summary'] })
    },
  })

  const busy = save.isPending || complete.isPending || publishSession.isPending
  const close = () => {
    if (
      !busy &&
      (!dirty || window.confirm('Có thông tin chưa lưu. Đóng và bỏ thay đổi?'))
    )
      onClose()
  }
  useEffect(() => {
    const old = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.querySelector<HTMLElement>('button')?.focus()
    return () => {
      document.body.style.overflow = overflow
      old?.focus()
    }
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const set = (key: keyof typeof form, value: string) => {
    setLocalError('')
    setForm((f) => ({ ...f, [key]: value }))
  }
  const handleSave = (event: FormEvent) => {
    event.preventDefault()
    const body = buildBody()
    if (!body) return
    save.mutate(body)
  }
  const ready = Boolean(
    (editable || ['COMPLETED', 'APPROVED'].includes(jd.status)) &&
    form.benefits.trim() &&
    form.employment_type &&
    form.work_mode &&
    form.contact_email.trim() &&
    form.application_instructions.trim() &&
    (form.work_mode === 'REMOTE' || form.work_location.trim()),
  )
  const preview = { ...jd, ...form }
  const hrsList = sessionOptions.data?.hrs || []

  return (
    <div
      className="jd-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="hrm-jd-title"
        className="jd-dialog"
        onKeyDown={(e) => {
          if (e.key === 'Tab') {
            const nodes = e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled)',
            )
            const first = nodes[0],
              last = nodes[nodes.length - 1]
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault()
              last?.focus()
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault()
              first?.focus()
            }
          }
        }}
      >
        <header>
          <div>
            <h2 id="hrm-jd-title">{jd.role}</h2>
          </div>
          <button
            type="button"
            aria-label="Đóng JD"
            disabled={busy}
            onClick={close}
          >
            ✕
          </button>
        </header>
        <form className="jd-editor-form" onSubmit={handleSave}>
          <div className="jd-dialog-content">
            <div className="jd-editor-heading">
              <span className={`jd-status ${editable ? 'sent' : 'completed'}`}>
                {jdStateLabels[jd.status] || jd.status}
              </span>
              <small>Cập nhật {date(jd.updated_at)}</small>
            </div>
            <div
              className="jd-view-tabs"
              role="group"
              aria-label="Chế độ xem JD"
            >
              <button
                type="button"
                className={tab === 'form' ? 'active' : ''}
                onClick={() => setTab('form')}
              >
                Thông tin tuyển dụng
              </button>
              <button
                type="button"
                className={tab === 'preview' ? 'active' : ''}
                onClick={() => setTab('preview')}
              >
                Bản JD đầy đủ
              </button>
              <button
                type="button"
                className={tab === 'history' ? 'active' : ''}
                onClick={() => setTab('history')}
              >
                Lịch sử xử lý
              </button>
              <button
                type="button"
                className={tab === 'sessions' ? 'active' : ''}
                onClick={() => setTab('sessions')}
              >
                Phiên tuyển dụng
                {summary.data?.[0]?.total ? ` (${summary.data[0].total})` : ''}
              </button>
            </div>
            {tab === 'sessions' ? (
              <>
                {summary.isLoading && (
                  <p role="status">Đang kiểm tra phiên hiện tại...</p>
                )}
                {summary.error && (
                  <div role="alert" className="jd-error">
                    Không tải được trạng thái phiên.{' '}
                    <button
                      type="button"
                      onClick={() => void summary.refetch()}
                    >
                      Thử lại
                    </button>
                  </div>
                )}
                {!ready && (
                  <div className="jd-info">
                    Cần hoàn thiện nội dung JD trước khi mở phiên.{' '}
                    <button
                      type="button"
                      className="ws-text-link"
                      onClick={() => setTab('form')}
                    >
                      Bổ sung thông tin
                    </button>
                  </div>
                )}
                {summary.isSuccess &&
                  !hasOpen &&
                  ready &&
                  (configureSession || !summary.data[0]?.total) && (
                    <section
                      className="jd-session-config jd-main-fields"
                      aria-label="Thiết lập phiên tuyển dụng"
                    >
                      <h3>Mở phiên cho {jd.role}</h3>
                      <div className="jd-two-fields">
                        <label>
                          HR phụ trách (email) *
                          <select
                            aria-label="HR phụ trách phiên"
                            disabled={busy || sessionOptions.isLoading}
                            value={assignedHrId}
                            onChange={(event) =>
                              setAssignedHrId(event.target.value)
                            }
                          >
                            <option value="">Chọn email HR...</option>
                            {hrsList.map((hr) => (
                              <option key={hr.id} value={hr.id}>
                                {hr.email} · {hr.fullname}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Hạn nhận CV (giờ Việt Nam) *
                          <input
                            type="datetime-local"
                            disabled={busy}
                            value={deadline}
                            onChange={(event) =>
                              setDeadline(event.target.value)
                            }
                          />
                        </label>
                      </div>
                      {sessionOptions.error && (
                        <p role="alert" className="jd-error">
                          {hmJdError(sessionOptions.error)}{' '}
                          <button
                            type="button"
                            onClick={() => void sessionOptions.refetch()}
                          >
                            Tải lại HR
                          </button>
                        </p>
                      )}
                      <p className="jd-section-note">
                        Mỗi phiên có một HR phụ trách. JD được giữ cố định; mã
                        nhận CV được tạo khi mở phiên.
                      </p>
                    </section>
                  )}
                <JdSessionsPanel
                  jdId={jd.id}
                  canOpen={
                    summary.isSuccess &&
                    !hasOpen &&
                    ready &&
                    !configureSession &&
                    !!summary.data[0]?.total
                  }
                  onOpen={() => setConfigureSession(true)}
                />
              </>
            ) : tab === 'preview' ? (
              <JdDocument
                jd={preview}
                draft={{
                  role: jd.role,
                  level: jd.level,
                  skills: jd.skills,
                  description: jd.description,
                  required_experience: jd.required_experience,
                  months: jd.min_experience_months?.toString() || '',
                }}
                status={editable ? 'Chờ bổ sung' : 'Đã hoàn thiện'}
              />
            ) : tab === 'history' ? (
              <section className="jd-history" aria-label="Lịch sử xử lý">
                {history.isLoading ? (
                  <p role="status">Đang tải lịch sử...</p>
                ) : history.error ? (
                  <div role="alert">
                    <p>{hmJdError(history.error)}</p>
                    <button
                      type="button"
                      className="ws-button secondary"
                      onClick={() => void history.refetch()}
                    >
                      Thử lại
                    </button>
                  </div>
                ) : !history.data?.items.length ? (
                  <p>Chưa có lịch sử xử lý.</p>
                ) : (
                  <>
                    {history.data.items.map((event) => (
                      <article key={event.id}>
                        <header>
                          <strong>
                            {event.action === 'SUBMITTED'
                              ? 'HM gửi JD'
                              : event.action === 'RECRUITMENT_INFO_UPDATED'
                                ? 'Bổ sung thông tin tuyển dụng'
                                : event.action === 'COMPLETED'
                                  ? 'Xác nhận hoàn thiện'
                                  : event.action}
                          </strong>
                          <small>
                            {event.actor_name} · {date(event.created_at)}
                          </small>
                        </header>
                        {event.changes ? (
                          <dl>
                            {Object.entries(event.changes).map(
                              ([field, change]) => (
                                <div key={field}>
                                  <dt>{labels[field] || field}</dt>
                                  <dd>
                                    <del>
                                      {valueLabels[change.before || ''] ||
                                        change.before ||
                                        'Chưa có'}
                                    </del>
                                    <span> → </span>
                                    <span>
                                      {valueLabels[change.after || ''] ||
                                        change.after ||
                                        'Đã xóa'}
                                    </span>
                                  </dd>
                                </div>
                              ),
                            )}
                          </dl>
                        ) : (
                          event.reason && <p>{event.reason}</p>
                        )}
                      </article>
                    ))}
                    <div className="jd-pagination">
                      <span>{history.data.total} sự kiện</span>
                      <button
                        type="button"
                        disabled={historyPage <= 1}
                        onClick={() => setHistoryPage((p) => p - 1)}
                      >
                        ← Trước
                      </button>
                      <button
                        type="button"
                        disabled={historyPage * 20 >= history.data.total}
                        onClick={() => setHistoryPage((p) => p + 1)}
                      >
                        Sau →
                      </button>
                    </div>
                  </>
                )}
              </section>
            ) : (
              <div className="jd-editor-grid">
                <div className="jd-main-fields">
                  <section>
                    <h3>Điều kiện làm việc</h3>
                    <div className="jd-two-fields">
                      <label>
                        Loại hình công việc *
                        <select
                          value={form.employment_type}
                          disabled={!editable || busy}
                          onChange={(e) =>
                            set('employment_type', e.target.value)
                          }
                        >
                          <option value="">Chọn loại hình...</option>
                          {[
                            'FULL_TIME',
                            'PART_TIME',
                            'INTERNSHIP',
                            'CONTRACT',
                            'FREELANCE',
                          ].map((v) => (
                            <option key={v} value={v}>
                              {valueLabels[v]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Hình thức làm việc *
                        <select
                          value={form.work_mode}
                          disabled={!editable || busy}
                          onChange={(e) => set('work_mode', e.target.value)}
                        >
                          <option value="">Chọn hình thức...</option>
                          {['ONSITE', 'HYBRID', 'REMOTE'].map((v) => (
                            <option key={v} value={v}>
                              {valueLabels[v]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label>
                      Địa điểm làm việc
                      {form.work_mode && form.work_mode !== 'REMOTE'
                        ? ' *'
                        : ''}
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={form.work_location}
                        disabled={!editable || busy}
                        onChange={(e) => set('work_location', e.target.value)}
                        placeholder="Địa chỉ làm việc hoặc phạm vi làm việc từ xa"
                      />
                    </label>
                  </section>
                  <section>
                    <h3>Quyền lợi & đãi ngộ</h3>
                    <label>
                      Quyền lợi dành cho ứng viên *
                      <textarea
                        rows={6}
                        maxLength={20000}
                        value={form.benefits}
                        disabled={!editable || busy}
                        onChange={(e) => set('benefits', e.target.value)}
                        placeholder="Bảo hiểm, nghỉ phép, đào tạo và các chính sách đãi ngộ..."
                      />
                    </label>
                  </section>
                  <section>
                    <h3>Liên hệ & ứng tuyển</h3>
                    <p className="ws-demo-note">
                      Email liên hệ dùng để giải đáp thông tin. Email nhận CV
                      được hệ thống tự sinh cho từng phiên; xuất bản đăng tuyển
                      từ phiên để có đúng địa chỉ.
                    </p>
                    <div className="jd-two-fields">
                      <label>
                        Email liên hệ *
                        <input
                          type="email"
                          maxLength={255}
                          value={form.contact_email}
                          disabled={!editable || busy}
                          onChange={(e) => set('contact_email', e.target.value)}
                          placeholder="recruitment@company.com"
                        />
                      </label>
                      <label>
                        Số điện thoại
                        <input
                          type="tel"
                          maxLength={30}
                          value={form.contact_phone}
                          disabled={!editable || busy}
                          onChange={(e) => set('contact_phone', e.target.value)}
                          placeholder="Không bắt buộc"
                        />
                      </label>
                    </div>
                    <label>
                      Hướng dẫn ứng tuyển *
                      <textarea
                        rows={5}
                        maxLength={10000}
                        value={form.application_instructions}
                        disabled={!editable || busy}
                        onChange={(e) =>
                          set('application_instructions', e.target.value)
                        }
                        placeholder="Yêu cầu file CV và các lưu ý. Email nhận CV được tự động bổ sung khi xuất JD từ phiên."
                      />
                    </label>
                  </section>
                </div>
                <aside className="jd-editor-aside">
                  <div>
                    <p className="ws-eyebrow">THÔNG TIN TỪ HM</p>
                    <h3>{jd.role}</h3>
                    <p>
                      {jd.level || 'Chưa phân cấp'} ·{' '}
                      {jd.min_experience_months == null
                        ? 'Kinh nghiệm theo yêu cầu JD'
                        : `${jd.min_experience_months} tháng kinh nghiệm tối thiểu`}
                    </p>
                    <p>{jd.skills.join(' · ')}</p>
                    <ul>
                      {[
                        {
                          label: 'Loại hình công việc',
                          ok: Boolean(form.employment_type),
                        },
                        {
                          label: 'Hình thức làm việc',
                          ok: Boolean(form.work_mode),
                        },
                        {
                          label: 'Địa điểm làm việc',
                          ok: Boolean(
                            form.work_mode === 'REMOTE' ||
                            (form.work_mode && form.work_location.trim()),
                          ),
                        },
                        {
                          label: 'Quyền lợi & đãi ngộ',
                          ok: Boolean(form.benefits.trim()),
                        },
                        {
                          label: 'Email liên hệ',
                          ok: Boolean(form.contact_email.trim()),
                        },
                        {
                          label: 'Hướng dẫn ứng tuyển',
                          ok: Boolean(form.application_instructions.trim()),
                        },
                      ].map((v) => (
                        <li key={v.label} className={v.ok ? 'complete' : ''}>
                          <span>{v.ok ? '✓' : '○'}</span>
                          {v.label}
                        </li>
                      ))}
                    </ul>
                    <small>
                      Điền đủ các mục * để phân công HR và đăng phiên.
                    </small>
                  </div>
                </aside>
              </div>
            )}
          </div>
          {(localError ||
            save.error ||
            complete.error ||
            publishSession.error) && (
            <div
              role="alert"
              className="jd-error"
              style={{ margin: '8px 30px 0' }}
            >
              {localError ||
                hmJdError(save.error || complete.error || publishSession.error)}
            </div>
          )}
          {publishedCode && (
            <div className="hrm-success-banner" role="status">
              <span>
                Đã mở phiên tuyển dụng <strong>#{publishedCode}</strong> thành
                công!
              </span>
            </div>
          )}
          <footer className="jd-dialog-footer">
            <ExportJdPdfButton jd={jd} />
            <span>
              {dirty
                ? 'Có thay đổi chưa lưu'
                : hasOpen
                  ? 'JD đã có phiên đang mở'
                  : ready
                    ? 'Đã đủ thông tin bắt buộc — Sẵn sàng phân công HR & đăng phiên'
                    : editable
                      ? 'Điền đủ các mục * để hiển thị Phân công HR & Đăng phiên'
                      : 'JD đã hoàn thiện'}
            </span>
            <div>
              <button
                type="button"
                className="ws-button secondary"
                disabled={busy}
                onClick={close}
              >
                Đóng
              </button>
              {editable && (
                <button
                  type="submit"
                  className="ws-button secondary"
                  disabled={busy || !dirty || tab !== 'form'}
                >
                  {save.isPending ? 'Đang lưu...' : 'Lưu thông tin'}
                </button>
              )}
              {tab !== 'sessions' && (
                <button
                  type="button"
                  className="ws-button"
                  disabled={busy}
                  onClick={() => setTab('sessions')}
                >
                  {hasOpen
                    ? 'Xem phiên đang mở'
                    : ready
                      ? 'Thiết lập phiên'
                      : 'Xem phiên tuyển dụng'}
                </button>
              )}
              {tab === 'sessions' &&
                ready &&
                summary.isSuccess &&
                !hasOpen &&
                (configureSession || !summary.data[0]?.total) && (
                  <button
                    type="button"
                    className="ws-button"
                    disabled={busy || !assignedHrId || !deadline}
                    onClick={() => publishSession.mutate()}
                  >
                    {publishSession.isPending
                      ? 'Đang mở phiên...'
                      : editable
                        ? 'Hoàn thiện JD & mở phiên'
                        : 'Xác nhận mở phiên'}
                  </button>
                )}
            </div>
          </footer>
        </form>
      </section>
    </div>
  )
}
