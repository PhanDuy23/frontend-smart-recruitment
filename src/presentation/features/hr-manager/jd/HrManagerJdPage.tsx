import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { env } from '@/env'
import {
  hrManagerJdApi,
  type RecruitmentInfo,
} from '@/infrastructure/services/hrManagerJdApi'
import { hmJdError } from '@/infrastructure/services/hmJdApi'
import { recruitmentSessionsApi } from '@/infrastructure/services/recruitmentSessionsApi'
import type { HmJd } from '@/domain/models/HmJd'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import { formatExperienceYears } from '@/shared/experience'
import JdDocument from '@/presentation/features/hiring-manager/jd/JdDocument'
import ExportJdPdfButton from '@/presentation/features/hiring-manager/jd/ExportJdPdfButton'
import { toast } from 'sonner'
import { RejectJdModal } from './RejectJdModal'
import '@/presentation/features/hiring-manager/jd/jd.css'
import './jd-manager.css'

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
  const [status, setStatus] = useState<
    '' | 'PENDING_COMPLETION' | 'COMPLETED' | 'REJECTED'
  >('PENDING_COMPLETION')
  const [search, setSearch] = useState('')
  const [draftSearch, setDraftSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string | null>(null)

  // Sorting state
  type SortField = 'role' | 'min_experience_months' | 'work_location' | 'status' | 'updated_at'
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')

  const handleSort = (field: string) => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc')
      } else {
        setSortField(null)
        setSortDirection('asc')
      }
    } else {
      setSortField(field as SortField)
      setSortDirection('asc')
    }
  }

  const list = useQuery({
    queryKey: ['hrm-jds', { status, search, page }],
    queryFn: ({ signal }) =>
      hrManagerJdApi.list(
        { page, page_size: 20, search, ...(status ? { status } : {}) },
        signal,
      ),
    retry: false,
  })

  // Client-side sorted items
  const sortedItems = useMemo(() => {
    const raw = list.data?.items || []
    if (!sortField) return raw
    return [...raw].sort((a, b) => {
      let valA: any = a[sortField]
      let valB: any = b[sortField]

      if (valA === undefined || valA === null) valA = ''
      if (valB === undefined || valB === null) valB = ''

      if (typeof valA === 'string' && typeof valB === 'string') {
        const cmp = valA.localeCompare(valB, 'vi', { sensitivity: 'base' })
        return sortDirection === 'asc' ? cmp : -cmp
      }

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDirection === 'asc' ? valA - valB : valB - valA
      }

      if (sortField === 'updated_at') {
        const timeA = new Date(valA).getTime() || 0
        const timeB = new Date(valB).getTime() || 0
        return sortDirection === 'asc' ? timeA - timeB : timeB - timeA
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  }, [list.data?.items, sortField, sortDirection])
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
      <section className="ws-panel jd-list">
        <div className="ws-table-toolbar hrm-toolbar">
          <label className="ws-search">
            <svg
              className="hrm-search-icon"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              aria-label="Tìm JD đã gửi"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Tìm theo vị trí, kỹ năng hoặc nội dung JD..."
            />
          </label>

          <div className="hrm-toolbar-right">
            <select
              id="hrm-status-filter-select"
              aria-label="Lọc trạng thái JD"
              value={status}
              onChange={(e) => {
                setStatus(
                  e.target.value as '' | 'PENDING_COMPLETION' | 'COMPLETED' | 'REJECTED',
                )
                setPage(1)
              }}
              className="hrm-filter-select"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING_COMPLETION">Chờ hoàn thiện</option>
              <option value="COMPLETED">Đã hoàn thiện</option>
              <option value="REJECTED">Đã từ chối</option>
            </select>

            <span className="hrm-count-badge">
              Hiển thị <strong>{list.data?.total ?? '—'}</strong> JD
            </span>

            <button
              type="button"
              className="hrm-refresh-btn"
              disabled={list.isFetching}
              onClick={() => {
                void list.refetch()
              }}
            >
              <svg
                className={list.isFetching ? 'hrm-spin' : undefined}
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="23 4 23 10 17 10" />
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </svg>
              Làm mới
            </button>
          </div>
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
              <table className="ws-table jd-table hrm-table">
                <thead>
                  <tr>
                    <SortableTh
                      field="role"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Vị trí & Yêu cầu
                    </SortableTh>
                    <SortableTh>Kỹ năng chuyên môn</SortableTh>
                    <SortableTh
                      field="work_location"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Hình thức & Địa điểm
                    </SortableTh>
                    <SortableTh
                      field="status"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Trạng thái
                    </SortableTh>
                    <SortableTh
                      field="updated_at"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Cập nhật
                    </SortableTh>
                    <SortableTh align="right">Thao tác</SortableTh>
                  </tr>
                </thead>
                <tbody>
                  {sortedItems.map((jd) => {
                    const isPending = jd.status === 'PENDING_COMPLETION'
                    const isRejected = jd.status === 'REJECTED'
                    const statusClass = isRejected
                      ? 'rejected'
                      : isPending
                        ? 'sent'
                        : 'completed'
                    const statusLabel = isRejected
                      ? 'Đã từ chối'
                      : isPending
                        ? 'Chờ hoàn thiện'
                        : 'Đã hoàn thiện'
                    const empLabel = jd.employment_type
                      ? valueLabels[jd.employment_type] || jd.employment_type
                      : null
                    const modeLabel = jd.work_mode
                      ? valueLabels[jd.work_mode] || jd.work_mode
                      : null

                    return (
                      <tr key={jd.id} onClick={() => setSelected(jd.id)}>
                        <td>
                          <div className="hrm-role-cell">
                            <div className="hrm-role-top">
                              <button
                                type="button"
                                className="jd-title-link"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setSelected(jd.id)
                                }}
                              >
                                {jd.role}
                              </button>
                              {jd.level ? (
                                <span className="hrm-level-badge">
                                  {jd.level}
                                </span>
                              ) : (
                                <span className="hrm-level-badge muted">
                                  Chưa phân cấp
                                </span>
                              )}
                            </div>
                            <small className="hrm-exp-sub">
                              {jd.min_experience_months == null
                                ? 'Không giới hạn số tháng kinh nghiệm'
                                : jd.min_experience_months <= 0
                                  ? 'Không yêu cầu kinh nghiệm'
                                  : `Tối thiểu ${formatExperienceYears(jd.min_experience_months)} kinh nghiệm`}
                            </small>
                          </div>
                        </td>
                        <td>
                          <div className="jd-skill-tags">
                            {(jd.skills || []).slice(0, 3).map((s) => (
                              <span key={s} title={s}>
                                {s}
                              </span>
                            ))}
                            {(jd.skills || []).length > 3 && (
                              <span className="more">
                                +{(jd.skills || []).length - 3}
                              </span>
                            )}
                            {!(jd.skills || []).length && (
                              <small>Chưa thêm kỹ năng</small>
                            )}
                          </div>
                        </td>
                        <td>
                          {empLabel || modeLabel || jd.work_location ? (
                            <div className="hrm-work-info">
                              <strong>
                                {[empLabel, modeLabel]
                                  .filter(Boolean)
                                  .join(' · ') || '—'}
                              </strong>
                              <small>
                                {jd.work_location ||
                                  (jd.work_mode === 'REMOTE'
                                    ? 'Làm việc từ xa'
                                    : 'Chưa cập nhật địa điểm')}
                              </small>
                            </div>
                          ) : (
                            <span className="hrm-missing-tag">
                              Chưa bổ sung điều kiện
                            </span>
                          )}
                        </td>
                        <td>
                          <span
                            className={`jd-status hrm-status-pill ${statusClass}`}
                          >
                            <span className="hrm-status-dot" />
                            {statusLabel}
                          </span>
                        </td>
                        <td className="hrm-date-cell">
                          {date(jd.updated_at)}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className={`hrm-row-action ${isPending ? 'primary' : 'secondary'}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelected(jd.id)
                            }}
                          >
                            {isPending ? 'Bổ sung thông tin ↗' : 'Chi tiết'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <DataTablePagination
              page={page}
              pageSize={20}
              total={list.data.total}
              onPageChange={setPage}
              label="JD"
            />
          </>
        )}
      </section>
      <p className="ws-demo-note">
        Sau khi điền đủ các thông tin bắt buộc (*), bạn có thể phân công HR phụ
        trách và đăng phiên tuyển dụng trực tiếp.
      </p>
      {selected && (
        <ManagerDialog id={selected} onClose={() => setSelected(null)} />
      )}
    </main>
  )
}
function ManagerDialog({ id, onClose }: { id: string; onClose: () => void }) {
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
      key={`${id}:${query.data.updated_at}:${query.data.status}`}
      jd={query.data}
      onClose={onClose}
    />
  )
}
function ManagerEditor({ jd, onClose }: { jd: HmJd; onClose: () => void }) {
  const cache = useQueryClient()
  const panel = useRef<HTMLElement>(null)
  const isRejected = jd.status === 'REJECTED'
  const editable = jd.status === 'PENDING_COMPLETION'
  const canReject =
    jd.status === 'PENDING_COMPLETION' || jd.status === 'COMPLETED'
  const defaultMailbox =
    env.VITE_GMAIL_MAILBOX || 'hoanghaothien000@gmail.com'
  const defaultInstructions =
    `Ứng viên gửi email ứng tuyển đính kèm CV đến ${defaultMailbox} với tiêu đề chứa mã đợt tuyển dụng hoặc gửi trực tiếp tới email của phiên.`
  const initial = {
    benefits: jd.benefits || '',
    contact_email: jd.contact_email || defaultMailbox,
    contact_phone: jd.contact_phone || '',
    application_instructions: jd.application_instructions || defaultInstructions,
  }
  const [form, setForm] = useState(initial)
  const [tab, setTab] = useState<'form' | 'preview' | 'history'>(
    editable ? 'form' : 'preview',
  )
  const [historyPage, setHistoryPage] = useState(1)
  const [localError, setLocalError] = useState('')
  const [assignedHrId, setAssignedHrId] = useState('')
  const [publishedSession, setPublishedSession] = useState<{
    id: string
    intake_code: string | null
    application_email?: string | null
  } | null>(null)
  const [copiedSyntax, setCopiedSyntax] = useState(false)
  const [copiedEmail, setCopiedEmail] = useState(false)

  // Rejection / Request changes state
  const [rejecting, setRejecting] = useState(false)
  const [rejectMode, setRejectMode] = useState<'REJECTED' | 'REQUESTED_CHANGES'>('REJECTED')
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')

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
    return {
      benefits: form.benefits.trim() || null,
      employment_type: jd.employment_type || null,
      work_mode: jd.work_mode || null,
      work_location: jd.work_location || null,
      contact_email: form.contact_email.trim() || defaultMailbox,
      contact_phone: form.contact_phone.trim() || null,
      application_instructions:
        form.application_instructions.trim() || defaultInstructions,
    } as RecruitmentInfo
  }
  const save = useMutation({
    mutationFn: async (body: RecruitmentInfo) => {
      const updated = await hrManagerJdApi.update(jd.id, body)
      const isCompleteReady = Boolean(
        updated.status === 'PENDING_COMPLETION' &&
          updated.role?.trim() &&
          updated.level?.trim() &&
          updated.description?.trim() &&
          (updated.skills?.length ?? 0) > 0 &&
          updated.benefits?.trim() &&
          updated.employment_type &&
          updated.work_mode &&
          (updated.work_mode === 'REMOTE' || updated.work_location?.trim()) &&
          updated.contact_email?.trim() &&
          updated.application_instructions?.trim(),
      )
      if (isCompleteReady) {
        try {
          const completed = await hrManagerJdApi.complete(jd.id)
          return { jd: completed, autoCompleted: true }
        } catch {
          return { jd: updated, autoCompleted: false }
        }
      }
      return { jd: updated, autoCompleted: false }
    },
    retry: false,
    onSuccess: ({ jd: updated, autoCompleted }) => {
      saved(updated)
      toast.success(
        autoCompleted
          ? 'Đã lưu và tự động chuyển JD sang trạng thái Đã hoàn thiện!'
          : 'Đã lưu thông tin tuyển dụng thành công!',
      )
    },
    onError: (err: any) => {
      toast.error(hmJdError(err) || 'Không thể lưu thông tin tuyển dụng.')
    },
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
    onSuccess: (updated) => {
      saved(updated)
      toast.success('Đã hoàn thiện JD thành công!')
    },
    onError: (err: any) => {
      toast.error(hmJdError(err) || 'Không thể hoàn thiện JD.')
    },
  })

  const publishSession = useMutation({
    mutationFn: async () => {
      // 1. If JD is still PENDING_COMPLETION, save & complete it first
      if (editable) {
        const body = buildBody()
        if (!body) throw new Error('Thông tin tuyển dụng chưa hợp lệ.')
        await hrManagerJdApi.update(jd.id, body)
        const completedJd = await hrManagerJdApi.complete(jd.id)
        saved(completedJd)
      }
      // 2. Create recruitment session with selected HR
      const slug = jd.role
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 24)
      const intakeCode = `${slug || 'job'}-${Math.floor(100 + Math.random() * 900)}`
      const now = Date.now()
      const deadline = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString()
      const sla = new Date(now + 45 * 24 * 60 * 60 * 1000).toISOString()

      return recruitmentSessionsApi.create({
        jd_id: jd.id,
        assigned_hr_id: assignedHrId || null,
        intake_code: intakeCode,
        headcount: 1,
        application_deadline: deadline,
        sla_due_at: sla,
      })
    },
    retry: false,
    onSuccess: (createdSession) => {
      setPublishedSession(createdSession)
      void cache.invalidateQueries({ queryKey: ['rs-options'] })
      toast.success(
        `Đã tạo phiên tuyển dụng #${createdSession.intake_code || jd.role} thành công!`,
      )
    },
    onError: (err: any) => {
      toast.error(hmJdError(err) || 'Không thể đăng phiên tuyển dụng.')
    },
  })

  const reject = useMutation({
    mutationFn: async (reason: string) => {
      const clean = reason.trim()
      if (!clean) {
        setRejectError(
          rejectMode === 'REQUESTED_CHANGES'
            ? 'Nội dung yêu cầu chỉnh sửa không được để trống.'
            : 'Lý do từ chối không được để trống.',
        )
        throw new Error('Vui lòng nhập lý do.')
      }
      return rejectMode === 'REQUESTED_CHANGES'
        ? hrManagerJdApi.requestChanges(jd.id, clean)
        : hrManagerJdApi.reject(jd.id, clean)
    },
    retry: false,
    onSuccess: (updated) => {
      saved(updated)
      setRejecting(false)
      setRejectReason('')
      setRejectError('')
      toast.success(
        rejectMode === 'REQUESTED_CHANGES'
          ? 'Đã gửi yêu cầu chỉnh sửa về Hiring Manager!'
          : 'Đã từ chối yêu cầu JD thành công!',
      )
    },
    onError: (err: any) => {
      toast.error(
        hmJdError(err) ||
          (rejectMode === 'REQUESTED_CHANGES'
            ? 'Không thể gửi yêu cầu chỉnh sửa.'
            : 'Không thể từ chối JD.'),
      )
    },
  })

  const busy =
    save.isPending ||
    complete.isPending ||
    publishSession.isPending ||
    reject.isPending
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
  const hasWorkplace = Boolean(
    jd.employment_type &&
    jd.work_mode &&
    (jd.work_mode === 'REMOTE' || jd.work_location?.trim()),
  )
  const ready = Boolean(form.benefits.trim() && hasWorkplace)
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
        className="jd-dialog hrm-manager-dialog"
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
            <p className="ws-eyebrow">HR MANAGER / HOÀN THIỆN JD</p>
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
              <span
                className={`jd-status ${
                  isRejected ? 'rejected' : editable ? 'sent' : 'completed'
                }`}
              >
                {isRejected
                  ? 'Đã từ chối'
                  : editable
                    ? 'Chờ hoàn thiện'
                    : 'Đã hoàn thiện'}
              </span>
              <small>Cập nhật {date(jd.updated_at)}</small>
            </div>

            {isRejected && (
              <div className="hrm-rejected-banner" role="alert">
                <div className="hrm-rejected-banner-header">
                  <span className="hrm-rejected-icon">✕</span>
                  <strong>Yêu cầu JD này đã bị HR Manager từ chối</strong>
                </div>
                {jd.reason && (
                  <div className="hrm-rejected-reason-box">
                    <span className="hrm-rejected-label">Lý do từ chối:</span>
                    <p className="hrm-rejected-text">{jd.reason}</p>
                  </div>
                )}
              </div>
            )}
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
            </div>
            {tab === 'preview' ? (
              <JdDocument
                jd={preview}
                draft={{
                  role: jd.role,
                  level: jd.level,
                  skills: jd.skills || [],
                  description: jd.description,
                  required_experience: jd.required_experience,
                  months: jd.min_experience_months?.toString() || '',
                }}
                status={
                  isRejected
                    ? 'Đã từ chối'
                    : editable
                      ? 'Chờ hoàn thiện'
                      : 'Đã hoàn thiện'
                }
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
                                  : event.action === 'REJECTED'
                                    ? 'HR Manager từ chối JD'
                                    : event.action === 'APPROVED'
                                      ? 'HR Manager phê duyệt'
                                      : event.action === 'REQUESTED_CHANGES'
                                        ? 'Yêu cầu chỉnh sửa'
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
                          event.reason && (
                            <div
                              className={
                                event.action === 'REJECTED'
                                  ? 'hrm-history-reason'
                                  : undefined
                              }
                            >
                              {event.action === 'REJECTED' && (
                                <strong>Lý do từ chối: </strong>
                              )}
                              <span>{event.reason}</span>
                            </div>
                          )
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
              <div className="jd-editor-grid hrm-editor-grid">
                <div className="jd-main-fields">
                  <section>
                    <h3>
                      <span>01</span> Điều kiện làm việc (từ Hiring Manager)
                    </h3>
                    {!hasWorkplace && (
                      <div
                        role="alert"
                        className="jd-error"
                        style={{ marginBottom: '12px' }}
                      >
                        Hiring Manager chưa điền đủ điều kiện làm việc (Loại hình / Hình thức / Địa điểm). Hãy bấm <strong>Yêu cầu chỉnh sửa</strong> để Hiring Manager bổ sung trước khi đăng phiên.
                      </div>
                    )}
                    <div className="jd-two-fields">
                      <label>
                        Loại hình công việc
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={
                            (jd.employment_type &&
                              valueLabels[jd.employment_type]) ||
                            jd.employment_type ||
                            'Chưa thiết lập'
                          }
                        />
                      </label>
                      <label>
                        Hình thức làm việc
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={
                            (jd.work_mode && valueLabels[jd.work_mode]) ||
                            jd.work_mode ||
                            'Chưa thiết lập'
                          }
                        />
                      </label>
                    </div>
                    <label>
                      Địa điểm làm việc
                      <input
                        type="text"
                        readOnly
                        disabled
                        value={jd.work_location || 'Chưa thiết lập'}
                      />
                    </label>
                  </section>
                  <section>
                    <h3>
                      <span>02</span> Quyền lợi & đãi ngộ
                    </h3>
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
                    <h3>
                      <span>03</span> Tiếp nhận hồ sơ & Liên hệ
                    </h3>
                    <label>
                      Email tiếp nhận hồ sơ
                      <input
                        type="email"
                        readOnly
                        disabled
                        value={defaultMailbox}
                      />
                    </label>
                    <label style={{ marginTop: '14px' }}>
                      Số điện thoại liên hệ (tuỳ chọn)
                      <input
                        type="tel"
                        maxLength={30}
                        value={form.contact_phone}
                        disabled={!editable || busy}
                        onChange={(e) => set('contact_phone', e.target.value)}
                        placeholder="Ví dụ: 0912 345 678 (không bắt buộc)"
                      />
                    </label>
                  </section>
                </div>
                <aside className="jd-editor-aside hrm-editor-aside">
                  <div className="hrm-hm-card">
                    <div className="hrm-hm-card-header">
                      <div>
                        <p className="ws-eyebrow">THÔNG TIN TỪ HM</p>
                        <h3 className="hrm-hm-title">{jd.role}</h3>
                      </div>
                      <div className="hrm-hm-badges">
                        {jd.level && (
                          <span className="hrm-badge level">{jd.level}</span>
                        )}
                        <span className="hrm-badge exp">
                          {jd.min_experience_months == null
                            ? 'Kinh nghiệm theo JD'
                            : jd.min_experience_months <= 0
                              ? 'Không yêu cầu kinh nghiệm'
                              : `${formatExperienceYears(jd.min_experience_months)} KN tối thiểu`}
                        </span>
                      </div>
                    </div>

                    <div className="hrm-hm-section">
                      <h4>Kỹ năng yêu cầu</h4>
                      <div className="hrm-hm-skills">
                        {jd.skills && jd.skills.length > 0 ? (
                          jd.skills.map((skill) => (
                            <span key={skill} className="hrm-hm-skill-tag">
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className="hrm-empty-hint">
                            Chưa có kỹ năng cụ thể
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="hrm-hm-section">
                      <h4>Yêu cầu kinh nghiệm</h4>
                      {jd.required_experience ? (
                        <p className="hrm-hm-text jd-preserve-lines">
                          {jd.required_experience}
                        </p>
                      ) : (
                        <p className="hrm-empty-hint">Theo quy định vị trí</p>
                      )}
                    </div>

                    <div className="hrm-hm-section">
                      <h4>Mô tả công việc & trách nhiệm</h4>
                      <div className="hrm-hm-description">
                        {jd.description ? (
                          <p className="hrm-hm-text jd-preserve-lines">
                            {jd.description}
                          </p>
                        ) : (
                          <p className="hrm-empty-hint">
                            Chưa có mô tả chi tiết
                          </p>
                        )}
                      </div>
                    </div>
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
                hmJdError(
                  save.error || complete.error || publishSession.error,
                )}
            </div>
          )}
          {publishedSession && (
            <div className="hrm-session-success-box" role="status">
              <div className="hrm-session-success-header">
                <span className="hrm-success-icon">✓</span>
                <div>
                  <strong>
                    Đã hoàn thiện JD và mở phiên tuyển dụng #{publishedSession.intake_code || publishedSession.id} thành công!
                  </strong>
                  <p>Hệ thống đã tự động liên kết hòm thư nhận hồ sơ và quy tắc phân luồng CV cho đợt tuyển này.</p>
                </div>
              </div>

              <div className="hrm-session-instructions-card">
                <div className="hrm-instruction-title">
                  <span className="ws-eyebrow">HƯỚNG DẪN ỨNG TUYỂN DÀNH CHO ỨNG VIÊN</span>
                </div>

                <div className="hrm-syntax-block">
                  <p className="hrm-syntax-intro">
                    Ứng viên gửi email ứng tuyển đính kèm file CV về hòm thư tuyển dụng:
                  </p>

                  <div className="hrm-syntax-item">
                    <span className="hrm-syntax-name">1. Tiêu đề email theo cú pháp chuẩn:</span>
                    <div className="hrm-code-copy-group">
                      <code className="hrm-syntax-code">
                        [{publishedSession.intake_code}] - [Họ tên ứng viên] - Ứng tuyển {jd.role}
                      </code>
                      <button
                        type="button"
                        className="hrm-copy-btn"
                        onClick={() => {
                          void navigator.clipboard.writeText(
                            `[${publishedSession.intake_code}] - [Họ tên ứng viên] - Ứng tuyển ${jd.role}`,
                          )
                          setCopiedSyntax(true)
                          setTimeout(() => setCopiedSyntax(false), 2000)
                        }}
                      >
                        {copiedSyntax ? '✓ Đã sao chép' : 'Sao chép cú pháp'}
                      </button>
                    </div>
                  </div>

                  <div className="hrm-syntax-item">
                    <span className="hrm-syntax-name">
                      2. Hoặc gửi trực tiếp đến địa chỉ email riêng của phiên:
                    </span>
                    <div className="hrm-code-copy-group">
                      <code className="hrm-syntax-code">
                        {publishedSession.application_email ||
                          defaultMailbox.replace(
                            '@',
                            `+${publishedSession.intake_code}@`,
                          )}
                      </code>
                      <button
                        type="button"
                        className="hrm-copy-btn"
                        onClick={() => {
                          const targetEmail =
                            publishedSession.application_email ||
                            defaultMailbox.replace(
                              '@',
                              `+${publishedSession.intake_code}@`,
                            )
                          void navigator.clipboard.writeText(targetEmail)
                          setCopiedEmail(true)
                          setTimeout(() => setCopiedEmail(false), 2000)
                        }}
                      >
                        {copiedEmail ? '✓ Đã sao chép' : 'Sao chép email'}
                      </button>
                    </div>
                  </div>

                  <p className="hrm-syntax-note">
                    💡 <em>Khi ứng viên gửi mail đúng cú pháp hoặc gửi tới email phiên ở trên, hệ thống sẽ tự động quét, bóc tách hồ sơ và bàn giao trực tiếp vào hàng chờ của HR phụ trách.</em>
                  </p>
                </div>
              </div>

              <div className="hrm-session-success-actions">
                <Link
                  to="/recruitment-sessions"
                  className="ws-button secondary"
                  onClick={onClose}
                >
                  Xem danh sách phiên ↗
                </Link>
                <button
                  type="button"
                  className="ws-button primary"
                  onClick={onClose}
                >
                  Đóng & Hoàn tất
                </button>
              </div>
            </div>
          )}
          <footer className="jd-dialog-footer">
            <div className="hrm-footer-left">
              <ExportJdPdfButton jd={jd} />
              {canReject && (
                <>
                  <button
                    type="button"
                    className="ws-button secondary"
                    disabled={busy}
                    onClick={() => {
                      setRejectMode('REQUESTED_CHANGES')
                      setRejecting(true)
                      setRejectReason('')
                      setRejectError('')
                    }}
                  >
                    Yêu cầu chỉnh sửa
                  </button>
                  <button
                    type="button"
                    className="jd-delete-button"
                    disabled={busy}
                    onClick={() => {
                      setRejectMode('REJECTED')
                      setRejecting(true)
                      setRejectReason('')
                      setRejectError('')
                    }}
                  >
                    ✕ Từ chối JD
                  </button>
                </>
              )}
            </div>
            <span>
              {publishedSession
                ? 'Đã mở phiên tuyển dụng thành công!'
                : isRejected
                  ? 'Yêu cầu JD đã bị từ chối'
                  : dirty
                    ? 'Có thay đổi chưa lưu'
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
              {editable && !publishedSession && (
                <button
                  type="submit"
                  className="ws-button secondary"
                  disabled={busy || (!dirty && !ready) || tab !== 'form'}
                >
                  {save.isPending ? 'Đang lưu...' : 'Lưu thông tin'}
                </button>
              )}
              {ready && !isRejected && !publishedSession && (
                <>
                  <select
                    aria-label="Phân công HR"
                    className="hrm-assign-hr-select"
                    value={assignedHrId}
                    disabled={busy}
                    onChange={(e) => setAssignedHrId(e.target.value)}
                  >
                    <option value="">Phân công HR (Chọn HR...)</option>
                    {hrsList.map((hr) => (
                      <option key={hr.id} value={hr.id}>
                        Phân công: {hr.fullname}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="ws-button hrm-publish-btn"
                    disabled={busy}
                    onClick={() => publishSession.mutate()}
                  >
                    {publishSession.isPending ? 'Đang đăng phiên...' : 'Đăng phiên ↗'}
                  </button>
                </>
              )}
            </div>
          </footer>
        </form>
      </section>

      {/* Reject / Request Changes JD Confirmation Modal */}
      <RejectJdModal
        isOpen={rejecting}
        isPending={reject.isPending}
        title={
          rejectMode === 'REQUESTED_CHANGES'
            ? 'Yêu cầu Hiring Manager chỉnh sửa JD'
            : undefined
        }
        description={
          rejectMode === 'REQUESTED_CHANGES'
            ? 'Nhập các nội dung cần Hiring Manager bổ sung hoặc chỉnh sửa lại trước khi gửi tiếp.'
            : undefined
        }
        confirmText={
          rejectMode === 'REQUESTED_CHANGES' ? 'Gửi yêu cầu chỉnh sửa' : undefined
        }
        reason={rejectReason}
        error={rejectError || (reject.error ? hmJdError(reject.error) : '')}
        onChangeReason={(val) => {
          setRejectReason(val)
          if (rejectError) setRejectError('')
        }}
        onClose={() => {
          setRejecting(false)
          setRejectReason('')
          setRejectError('')
        }}
        onConfirm={() => reject.mutate(rejectReason)}
      />
    </div>
  )
}
