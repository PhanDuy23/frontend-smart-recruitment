import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { hmJdApi, hmJdError } from '@/infrastructure/services/hmJdApi'
import type { HmJd, HmJdInput, HmJdStatus } from '@/domain/models/HmJd'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import JdDocument, { JD_LEVELS, JdRecruitmentInfo } from './JdDocument'
import ExportJdPdfButton from './ExportJdPdfButton'
import './jd.css'

export const jdLabels: Record<HmJdStatus, string> = {
  DRAFT: 'Bản nháp',
  COMPLETED: 'Đã hoàn thiện',
  PENDING_COMPLETION: 'Chờ HR Manager bổ sung',
  PENDING_HR: 'Chờ HR · luồng cũ',
  PENDING: 'Chờ duyệt · luồng cũ',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  REQUESTED_CHANGES: 'Yêu cầu chỉnh sửa',
}
const formatDate = (value: string) =>
  new Date(value).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  })
const isHm = (role?: string) => role?.toLowerCase() === 'hiring_manager'

export default function HmJdPage() {
  const { user } = useAuth()
  if (!isHm(user?.role?.name))
    return (
      <main className="ws-page">
        <div className="ws-page-heading">
          <div>
            <p className="ws-eyebrow">MÔ TẢ CÔNG VIỆC</p>
            <h1>Yêu cầu & JD</h1>
          </div>
        </div>
        <div className="ws-panel ws-empty">
          <h2>Không gian tạo JD dành cho Hiring Manager</h2>
          <p>
            Giao diện HR Manager bổ sung JD sẽ được triển khai ở bước tiếp theo.
          </p>
        </div>
      </main>
    )
  return <HmJdWorkspace />
}
function HmJdWorkspace() {
  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<HmJdStatus | ''>('')
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<{ id?: string } | null>(null)

  // Sorting state
  type SortField = 'role' | 'min_experience_months' | 'status' | 'updated_at'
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
    queryKey: ['hm-jds', { search, status, page }],
    queryFn: ({ signal }) =>
      hmJdApi.list(
        { page, page_size: 20, search, ...(status ? { status } : {}) },
        signal,
      ),
    retry: false,
  })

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
    const timer = setTimeout(() => {
      setSearch(draftSearch.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [draftSearch])
  return (
    <main className="ws-page hm-jd-page">
      <div className="ws-page-heading">
        <div>
          <p className="ws-eyebrow">HIRING MANAGER / JOB DESCRIPTIONS</p>
          <h1>JD của tôi</h1>
          <p>
            Xác định đúng nhu cầu, xây dựng nền tảng cho một đợt tuyển dụng tốt.
          </p>
        </div>
        <button className="ws-button" onClick={() => setDialog({})}>
          ＋ Tạo JD mới
        </button>
      </div>
      <section className="jd-guide">
        <div>
          <span className="jd-step-icon">01</span>
          <div>
            <strong>Soạn nội dung chuyên môn</strong>
            <p>Vị trí, nhiệm vụ, kỹ năng và kinh nghiệm.</p>
          </div>
        </div>
        <span className="jd-guide-arrow">→</span>
        <div>
          <span className="jd-step-icon">02</span>
          <div>
            <strong>Lưu nháp & kiểm tra</strong>
            <p>Tiếp tục chỉnh sửa trước khi gửi.</p>
          </div>
        </div>
        <span className="jd-guide-arrow">→</span>
        <div>
          <span className="jd-step-icon">03</span>
          <div>
            <strong>Gửi HR Manager</strong>
            <p>Bổ sung thông tin tuyển dụng và hoàn thiện.</p>
          </div>
        </div>
      </section>
      <section className="ws-panel jd-list">
        <div className="ws-table-toolbar">
          <label className="ws-search">
            ⌕
            <input
              aria-label="Tìm JD"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Tìm vị trí hoặc nội dung JD..."
            />
          </label>
          <select
            aria-label="Trạng thái JD"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as HmJdStatus | '')
              setPage(1)
            }}
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(jdLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <span>{list.data?.total ?? '—'} JD</span>
          <button
            className="ws-text-link"
            disabled={list.isFetching}
            onClick={() => void list.refetch()}
          >
            ↻ Làm mới
          </button>
        </div>
        {list.isLoading ? (
          <div className="jd-skeleton" aria-label="Đang tải danh sách JD">
            {[1, 2, 3].map((n) => (
              <div key={n} />
            ))}
          </div>
        ) : list.error ? (
          <div className="ws-empty" role="alert">
            <h2>Không tải được danh sách JD</h2>
            <p>{hmJdError(list.error)}</p>
            <button
              className="ws-button secondary"
              onClick={() => void list.refetch()}
            >
              Thử lại
            </button>
          </div>
        ) : !list.data?.items.length ? (
          <div className="ws-empty jd-empty">
            <span>▤</span>
            <h2>
              {search || status
                ? 'Không tìm thấy JD phù hợp'
                : 'Bắt đầu với JD đầu tiên'}
            </h2>
            <p>
              {search || status
                ? 'Thử đổi từ khóa hoặc bộ lọc trạng thái.'
                : 'Phác thảo vị trí bạn cần tuyển, lưu nháp và hoàn thiện trước khi gửi HR Manager.'}
            </p>
            <button
              className="ws-button secondary"
              onClick={() => {
                if (search || status) {
                  setDraftSearch('')
                  setSearch('')
                  setStatus('')
                  setPage(1)
                } else setDialog({})
              }}
            >
              {search || status ? 'Xóa bộ lọc' : '＋ Tạo bản nháp'}
            </button>
          </div>
        ) : (
          <>
            <div className="ws-table-scroll">
              <table className="ws-table jd-table">
                <thead>
                  <tr>
                    <SortableTh
                      field="role"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Vị trí tuyển dụng
                    </SortableTh>
                    <SortableTh>Kỹ năng chính</SortableTh>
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
                  {sortedItems.map((jd) => (
                    <tr key={jd.id}>
                      <td>
                        <button
                          className="jd-title-link"
                          onClick={() => setDialog({ id: jd.id })}
                        >
                          {jd.role}
                        </button>
                        <small>
                          {jd.level || 'Chưa có cấp bậc'} ·{' '}
                          {jd.min_experience_months == null
                            ? 'Chưa đặt kinh nghiệm tối thiểu'
                            : `${jd.min_experience_months} tháng kinh nghiệm`}
                        </small>
                      </td>
                      <td>
                        <div className="jd-skill-tags">
                          {jd.skills.slice(0, 3).map((s) => (
                            <span key={s}>{s}</span>
                          ))}
                          {jd.skills.length > 3 && (
                            <span>+{jd.skills.length - 3}</span>
                          )}
                          {!jd.skills.length && (
                            <small>Chưa thêm kỹ năng</small>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`jd-status ${
                            jd.status === 'DRAFT'
                              ? 'draft'
                              : jd.status === 'REJECTED'
                                ? 'rejected'
                                : 'sent'
                          }`}
                        >
                          {jdLabels[jd.status]}
                        </span>
                      </td>
                      <td>{formatDate(jd.updated_at)}</td>
                      <td>
                        <button
                          className="ws-text-link"
                          onClick={() => setDialog({ id: jd.id })}
                        >
                          {jd.status === 'DRAFT' ? 'Mở bản nháp ↗' : 'Xem JD ↗'}
                        </button>
                      </td>
                    </tr>
                  ))}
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
        Chỉ hiển thị JD do bạn tạo. JD đã gửi được giữ ở chế độ chỉ đọc.
      </p>
      {dialog && (
        <HmJdDialog
          key={dialog.id || 'new'}
          id={dialog.id}
          onClose={() => setDialog(null)}
          onSaved={(jd) => setDialog({ id: jd.id })}
        />
      )}
    </main>
  )
}

export function HmJdDialog({
  id,
  onClose,
  onSaved,
}: {
  id?: string
  onClose: () => void
  onSaved?: (jd: HmJd) => void
}) {
  const { user } = useAuth()
  const detail = useQuery({
    queryKey: ['hm-jd', id],
    queryFn: ({ signal }) => hmJdApi.detail(id!, signal),
    enabled: Boolean(id) && isHm(user?.role?.name),
    retry: false,
  })
  if (!isHm(user?.role?.name)) return null
  if (id && !detail.data)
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
            {detail.isLoading ? (
              <p role="status">Đang tải JD...</p>
            ) : (
              <div role="alert">
                <p>{hmJdError(detail.error)}</p>
                <button
                  className="ws-button secondary"
                  onClick={() => void detail.refetch()}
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
    <JdForm
      key={
        detail.data
          ? `${detail.data.id}:${detail.data.updated_at}:${detail.data.status}`
          : 'new'
      }
      initial={detail.data}
      onClose={onClose}
      onSaved={onSaved}
    />
  )
}

function parseSkillText(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/\r?\n/)
        .map((line) =>
          line
            .trim()
            .replace(/^[\u2022*-]\s+/, '')
            .trim(),
        )
        .filter(Boolean),
    ),
  ]
}

type FormState = {
  role: string
  level: string
  skills: string
  description: string
  required_experience: string
  months: string
}
function JdForm({
  initial,
  onClose,
  onSaved,
}: {
  initial?: HmJd
  onClose: () => void
  onSaved?: (jd: HmJd) => void
}) {
  const cache = useQueryClient()
  const baseline: FormState = {
    role: initial?.role || '',
    level: initial?.level || '',
    skills: initial?.skills.join('\n') || '',
    description: initial?.description || '',
    required_experience: initial?.required_experience || '',
    months: initial?.min_experience_months?.toString() || '',
  }
  const [form, setForm] = useState<FormState>(baseline)
  const [localError, setLocalError] = useState('')
  const [confirmSend, setConfirmSend] = useState(false)
  const [view, setView] = useState<'form' | 'document'>(
    initial && initial.status !== 'DRAFT' && initial.status !== 'REQUESTED_CHANGES'
      ? 'document'
      : 'form',
  )
  const panel = useRef<HTMLElement>(null)
  const editable =
    !initial ||
    initial.status === 'DRAFT' ||
    initial.status === 'REQUESTED_CHANGES'
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline)
  const invalidate = (jd: HmJd) => {
    cache.setQueryData(['hm-jd', jd.id], jd)
    void cache.invalidateQueries({ queryKey: ['hm-jds'] })
    onSaved?.(jd)
  }
  const buildInput = (): HmJdInput | null => {
    setLocalError('')
    const skills = parseSkillText(form.skills)
    const months = form.months.trim() === '' ? null : Number(form.months)
    if (!form.role.trim()) {
      setLocalError('Nhập tên vị trí tuyển dụng.')
      return null
    }
    if (months !== null && (!Number.isSafeInteger(months) || months < 0)) {
      setLocalError('Kinh nghiệm tối thiểu phải là số tháng nguyên không âm.')
      return null
    }
    if (skills.length > 100 || skills.some((s) => s.length > 100)) {
      setLocalError('Kiểm tra số lượng và độ dài kỹ năng.')
      return null
    }
    return {
      role: form.role.trim(),
      level: form.level.trim(),
      skills,
      description: form.description.trim(),
      required_experience: form.required_experience.trim(),
      min_experience_months: months,
    }
  }
  const save = useMutation({
    mutationFn: (body: HmJdInput) =>
      initial ? hmJdApi.update(initial.id, body) : hmJdApi.create(body),
    retry: false,
    onSuccess: invalidate,
  })
  const send = useMutation({
    mutationFn: async () => {
      const payload = buildInput()
      if (!payload) throw new Error('Dữ liệu JD chưa hợp lệ.')
      let targetId = initial?.id
      if (!initial) {
        const created = await hmJdApi.create(payload)
        targetId = created.id
      } else if (dirty) {
        await hmJdApi.update(initial.id, payload)
      }
      return hmJdApi.submit(targetId!)
    },
    retry: false,
    onSuccess: (jd) => {
      setConfirmSend(false)
      invalidate(jd)
    },
    onError: () => setConfirmSend(false),
  })
  const remove = useMutation({
    mutationFn: () => hmJdApi.deleteDraft(initial!.id),
    retry: false,
    onSuccess: () => {
      onClose()
      cache.removeQueries({ queryKey: ['hm-jd', initial!.id], exact: true })
      void cache.invalidateQueries({ queryKey: ['hm-jds'] })
    },
  })
  const busy = save.isPending || send.isPending || remove.isPending
  const close = () => {
    if (
      !busy &&
      (!dirty ||
        window.confirm('Bạn có thay đổi chưa lưu. Đóng và bỏ thay đổi?'))
    )
      onClose()
  }
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.querySelector<HTMLElement>('input,button')?.focus()
    return () => {
      document.body.style.overflow = overflow
      previous?.focus()
    }
  }, [])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (confirmSend) setConfirmSend(false)
        else close()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const set = (key: keyof FormState, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setLocalError('')
  }
  const handleSave = (event: FormEvent) => {
    event.preventDefault()
    const payload = buildInput()
    if (!payload) return
    save.mutate(payload)
  }
  const complete = Boolean(
    form.role.trim() &&
    form.level.trim() &&
    parseSkillText(form.skills).length &&
    form.description.trim() &&
    form.required_experience.trim(),
  )
  return (
    <div
      className="jd-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        ref={panel}
        className="jd-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="jd-dialog-title"
        onKeyDown={(e) => {
          if (e.key === 'Tab') {
            const nodes = e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]',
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
            <p className="ws-eyebrow">HIRING MANAGER / NỘI DUNG CHUYÊN MÔN</p>
            <h2 id="jd-dialog-title">
              {!initial
                ? 'Tạo JD mới'
                : editable
                  ? 'Hoàn thiện bản nháp'
                  : 'Chi tiết JD'}
            </h2>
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
        <form onSubmit={handleSave} className="jd-editor-form">
          <div className="jd-dialog-content">
            <div className="jd-editor-heading">
              <span
                className={`jd-status ${
                  editable
                    ? 'draft'
                    : initial?.status === 'REJECTED'
                      ? 'rejected'
                      : 'sent'
                }`}
              >
                {initial ? jdLabels[initial.status] : 'Bản nháp mới'}
              </span>
              {initial && (
                <small>Cập nhật {formatDate(initial.updated_at)}</small>
              )}
            </div>
            {initial?.status === 'REJECTED' && (
              <div className="hrm-rejected-banner" role="alert">
                <div className="hrm-rejected-banner-header">
                  <span className="hrm-rejected-icon">✕</span>
                  <strong>Yêu cầu JD này đã bị HR Manager từ chối</strong>
                </div>
                {initial.reason && (
                  <div className="hrm-rejected-reason-box">
                    <span className="hrm-rejected-label">Lý do từ chối:</span>
                    <p className="hrm-rejected-text">{initial.reason}</p>
                  </div>
                )}
              </div>
            )}
            {!editable && initial?.status !== 'REJECTED' && (
              <div className="jd-info">
                {initial?.status === 'PENDING_COMPLETION'
                  ? 'JD đã gửi HR Manager bổ sung thông tin tuyển dụng. Bạn có thể xem lại nội dung, không thể chỉnh sửa.'
                  : 'JD ở chế độ chỉ đọc.'}
              </div>
            )}
            <div
              className="jd-view-tabs"
              role="group"
              aria-label="Chế độ xem JD"
            >
              <button
                type="button"
                className={view === 'form' ? 'active' : ''}
                onClick={() => setView('form')}
              >
                {editable ? 'Nhập thông tin' : 'Thông tin JD'}
              </button>
              <button
                type="button"
                className={view === 'document' ? 'active' : ''}
                onClick={() => setView('document')}
              >
                Xem trước bản JD
              </button>
            </div>
            {view === 'document' ? (
              <JdDocument
                jd={initial}
                draft={{ ...form, skills: parseSkillText(form.skills) }}
                status={initial ? jdLabels[initial.status] : 'Bản nháp mới'}
              />
            ) : (
              <div className="jd-editor-grid">
                <div className="jd-main-fields">
                  <section>
                    <h3>
                      <span>01</span> Vị trí & cấp bậc
                    </h3>
                    <div className="jd-two-fields">
                      <label>
                        Vị trí tuyển dụng <em>*</em>
                        <input
                          value={form.role}
                          maxLength={255}
                          disabled={!editable || busy}
                          onChange={(e) => set('role', e.target.value)}
                          placeholder="Ví dụ: Backend Developer"
                        />
                      </label>
                      <label>
                        Cấp bậc
                        <select
                          value={form.level}
                          disabled={!editable || busy}
                          onChange={(e) => set('level', e.target.value)}
                        >
                          <option value="">Chọn cấp bậc...</option>
                          {form.level &&
                            !(JD_LEVELS as readonly string[]).includes(
                              form.level,
                            ) && (
                              <option value={form.level}>{form.level}</option>
                            )}
                          {JD_LEVELS.map((level) => (
                            <option key={level} value={level}>
                              {level}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </section>
                  <section>
                    <h3>
                      <span>02</span> Mô tả công việc
                    </h3>
                    <label>
                      Nhiệm vụ & trách nhiệm
                      <textarea
                        rows={7}
                        maxLength={20000}
                        value={form.description}
                        disabled={!editable || busy}
                        onChange={(e) => set('description', e.target.value)}
                        placeholder="Mô tả những công việc chính và trách nhiệm của vị trí..."
                      />
                    </label>
                  </section>
                  <section>
                    <h3>
                      <span>03</span> Kỹ năng & kinh nghiệm
                    </h3>
                    <label>
                      Kỹ năng cần có
                      <textarea
                        rows={6}
                        maxLength={10000}
                        value={form.skills}
                        disabled={!editable || busy}
                        onChange={(e) => set('skills', e.target.value)}
                      />
                    </label>
                    <label>
                      Yêu cầu kinh nghiệm
                      <textarea
                        rows={4}
                        maxLength={10000}
                        value={form.required_experience}
                        disabled={!editable || busy}
                        onChange={(e) =>
                          set('required_experience', e.target.value)
                        }
                        placeholder="Kinh nghiệm, kiến thức và năng lực cần có..."
                      />
                    </label>
                    <label className="jd-months">
                      Kinh nghiệm tối thiểu (tháng)
                      <input
                        inputMode="numeric"
                        type="number"
                        min="0"
                        step="1"
                        value={form.months}
                        disabled={!editable || busy}
                        onChange={(e) => set('months', e.target.value)}
                        placeholder="Không bắt buộc"
                      />
                    </label>
                  </section>
                  <JdRecruitmentInfo jd={initial} />
                </div>
                <aside className="jd-editor-aside">
                  <div>
                    <p className="ws-eyebrow">TRƯỚC KHI GỬI</p>
                    <h3>
                      Một JD rõ ràng,
                      <br />
                      một nhu cầu rõ ràng.
                    </h3>
                    <p>
                      Bạn phụ trách nội dung chuyên môn. HR Manager sẽ bổ sung
                      thông tin tuyển dụng ở bước tiếp theo.
                    </p>
                    <ul>
                      {[
                        { label: 'Vị trí tuyển dụng', ok: !!form.role.trim() },
                        { label: 'Cấp bậc', ok: !!form.level.trim() },
                        {
                          label: 'Mô tả công việc',
                          ok: !!form.description.trim(),
                        },
                        {
                          label: 'Kỹ năng cần có',
                          ok: !!parseSkillText(form.skills).length,
                        },
                        {
                          label: 'Yêu cầu kinh nghiệm',
                          ok: !!form.required_experience.trim(),
                        },
                      ].map((v) => (
                        <li key={v.label} className={v.ok ? 'complete' : ''}>
                          <span>{v.ok ? '✓' : '○'}</span>
                          {v.label}
                        </li>
                      ))}
                    </ul>
                    <small>
                      Có thể lưu nháp trước khi điền đủ thông tin. Sau khi gửi,
                      nội dung sẽ được khóa chỉnh sửa.
                    </small>
                  </div>
                </aside>
              </div>
            )}
          </div>
          {(localError || save.error || send.error || remove.error) && (
            <div
              role="alert"
              className="jd-error"
              style={{ margin: '8px 30px 0' }}
            >
              {localError ||
                hmJdError(save.error || send.error || remove.error)}
            </div>
          )}
          {confirmSend && (
            <div
              className="jd-confirm"
              role="alert"
              style={{ margin: '10px 30px 0' }}
            >
              <strong>Gửi JD cho HR Manager?</strong>
              <p>Nội dung chuyên môn sẽ không thể chỉnh sửa sau khi gửi.</p>
              <div>
                <button
                  type="button"
                  className="ws-button secondary"
                  disabled={busy}
                  onClick={() => setConfirmSend(false)}
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  className="ws-button"
                  disabled={busy}
                  onClick={() => send.mutate()}
                >
                  {send.isPending ? 'Đang gửi...' : 'Xác nhận gửi'}
                </button>
              </div>
            </div>
          )}
          <footer className="jd-dialog-footer">
            <ExportJdPdfButton jd={initial} />
            {initial && editable && (
              <button
                type="button"
                className="jd-delete-button"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      'Xóa bản nháp JD này? Nội dung đã lưu và thay đổi chưa lưu sẽ bị xóa. Không thể hoàn tác.',
                    )
                  )
                    remove.mutate()
                }}
              >
                {remove.isPending ? 'Đang xóa...' : 'Xóa bản nháp'}
              </button>
            )}
            <span>
              {editable
                ? dirty
                  ? 'Có thay đổi chưa lưu'
                  : initial
                    ? 'Đã lưu bản nháp'
                    : 'Chỉ cần tên vị trí để lưu nháp'
                : 'Nội dung chuyên môn được lưu trong hệ thống'}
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
                <>
                  <button
                    type="submit"
                    className="ws-button secondary"
                    disabled={busy || (!dirty && !!initial)}
                  >
                    {save.isPending
                      ? 'Đang lưu...'
                      : initial
                        ? 'Lưu thay đổi'
                        : 'Lưu bản nháp'}
                  </button>
                  <button
                    type="button"
                    className="ws-button"
                    disabled={busy || !complete}
                    onClick={() => {
                      if (confirmSend) {
                        send.mutate()
                      } else {
                        setConfirmSend(true)
                      }
                    }}
                  >
                    {send.isPending
                      ? 'Đang gửi...'
                      : confirmSend
                        ? 'Xác nhận gửi ↗'
                        : 'Gửi HR Manager ↗'}
                  </button>
                </>
              )}
            </div>
          </footer>
        </form>
      </section>
    </div>
  )
}
