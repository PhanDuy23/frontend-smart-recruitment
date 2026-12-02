import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { hmJdApi, hmJdError } from '@/infrastructure/services/hmJdApi'
import type { HmJd, HmJdInput, HmJdStatus } from '@/domain/models/HmJd'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import {
  formatExperienceYears,
  monthsToYearsInput,
  yearsToMonths,
  roundToHalfYear,
} from '@/shared/experience'
import JdDocument, { JD_LEVELS } from './JdDocument'
import ExportJdPdfButton from './ExportJdPdfButton'
import { toast } from 'sonner'
import { ConfirmModal } from '@/presentation/components/modal/ConfirmModal'
import './jd.css'

export const jdLabels: Record<HmJdStatus, string> = {
  DRAFT: 'Bản nháp',
  COMPLETED: 'Đã hoàn thiện',
  PENDING_COMPLETION: 'Chờ hoàn thiện',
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
            <h1>Yêu cầu tuyển dụng</h1>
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
  type SortField =
    | 'role'
    | 'level'
    | 'min_experience_months'
    | 'status'
    | 'updated_at'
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
          <button
            className="ws-text-link"
            disabled={list.isFetching}
            onClick={() => void list.refetch()}
          >
            ↻ Làm mới
          </button>
          <button
            className="ws-button"
            style={{ marginLeft: 'auto' }}
            onClick={() => setDialog({})}
          >
            ＋ Tạo yêu cầu tuyển dụng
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
                    <SortableTh
                      field="level"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Cấp bậc
                    </SortableTh>
                    <SortableTh
                      field="min_experience_months"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Kinh nghiệm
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
                  {sortedItems.map((jd) => (
                    <tr key={jd.id}>
                      <td>
                        <button
                          className="jd-title-link"
                          onClick={() => setDialog({ id: jd.id })}
                        >
                          {jd.role}
                        </button>
                      </td>
                      <td>
                        <span className="jd-level-badge">
                          {jd.level || 'Chưa phân cấp'}
                        </span>
                      </td>
                      <td>
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {jd.min_experience_months == null
                            ? 'Chưa yêu cầu'
                            : jd.min_experience_months === 0
                              ? 'Không yêu cầu'
                              : formatExperienceYears(jd.min_experience_months)}
                        </span>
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
                      <td className="text-right">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold shadow-xs transition cursor-pointer"
                          onClick={() => setDialog({ id: jd.id })}
                        >
                          Chi tiết ↗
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
  const [saveCount, setSaveCount] = useState(0)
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
          aria-label="Chi tiết yêu cầu tuyển dụng"
          className="jd-dialog"
        >
          <header>
            <h2>Chi tiết yêu cầu tuyển dụng</h2>
            <button autoFocus aria-label="Đóng" onClick={onClose}>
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
          ? `${detail.data.id}:${saveCount}:${detail.data.updated_at}:${detail.data.status}`
          : 'new'
      }
      initial={detail.data}
      onClose={onClose}
      onSaved={(jd) => {
        setSaveCount((c) => c + 1)
        onSaved?.(jd)
      }}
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

const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  FULL_TIME: 'Toàn thời gian',
  PART_TIME: 'Bán thời gian',
  INTERNSHIP: 'Thực tập',
  CONTRACT: 'Hợp đồng',
  FREELANCE: 'Tự do (Freelance)',
}

const WORK_MODE_LABELS: Record<string, string> = {
  ONSITE: 'Làm việc tại văn phòng (Onsite)',
  HYBRID: 'Kết hợp (Hybrid)',
  REMOTE: 'Làm việc từ xa (Remote)',
}

type FormState = {
  role: string
  level: string
  skills: string
  description: string
  required_experience: string
  years: string
  employment_type: string
  work_mode: string
  work_location: string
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
    skills: (initial?.skills ?? []).join('\n'),
    description: initial?.description || '',
    required_experience: initial?.required_experience || '',
    years: monthsToYearsInput(initial?.min_experience_months),
    employment_type: initial?.employment_type || '',
    work_mode: initial?.work_mode || '',
    work_location: initial?.work_location || '',
  }
  const [form, setForm] = useState<FormState>(baseline)
  const [localError, setLocalError] = useState('')
  const [confirmSend, setConfirmSend] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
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
    const months = yearsToMonths(form.years)
    if (!form.role.trim()) {
      setLocalError('Nhập tên vị trí tuyển dụng.')
      return null
    }
    if (form.years.trim() !== '' && months === null) {
      setLocalError('Kinh nghiệm tối thiểu phải là số năm hợp lệ (không âm).')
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
      employment_type: form.employment_type || null,
      work_mode: form.work_mode || null,
      work_location: form.work_location.trim() || null,
    }
  }
  const save = useMutation({
    mutationFn: (body: HmJdInput) =>
      initial ? hmJdApi.update(initial.id, body) : hmJdApi.create(body),
    retry: false,
    onSuccess: (jd) => {
      invalidate(jd)
      toast.success(
        initial
          ? 'Đã lưu thay đổi JD thành công!'
          : 'Đã tạo bản nháp JD thành công!',
      )
    },
    onError: (err: any) => {
      toast.error(hmJdError(err) || 'Không thể lưu JD. Vui lòng thử lại.')
    },
  })
  const send = useMutation({
    mutationFn: async () => {
      let targetId = initial?.id
      if (!initial) {
        const payload = buildInput()
        if (!payload) throw new Error('Dữ liệu JD chưa hợp lệ.')
        const created = await hmJdApi.create(payload)
        targetId = created.id
      } else if (dirty) {
        const payload = buildInput()
        if (!payload) throw new Error('Dữ liệu JD chưa hợp lệ.')
        await hmJdApi.update(initial.id, payload)
      }
      return hmJdApi.submit(targetId!)
    },
    retry: false,
    onSuccess: (jd) => {
      setConfirmSend(false)
      invalidate(jd)
      onClose()
      toast.success('Đã gửi JD cho HR Manager thành công!')
    },
    onError: (err: any) => {
      setConfirmSend(false)
      toast.error(hmJdError(err) || 'Không thể gửi JD cho HR Manager.')
    },
  })
  const remove = useMutation({
    mutationFn: () => hmJdApi.deleteDraft(initial!.id),
    retry: false,
    onSuccess: () => {
      setConfirmDelete(false)
      onClose()
      cache.removeQueries({ queryKey: ['hm-jd', initial!.id], exact: true })
      void cache.invalidateQueries({ queryKey: ['hm-jds'] })
      toast.success('Đã xóa bản nháp JD thành công!')
    },
    onError: (err: any) => {
      setConfirmDelete(false)
      toast.error(hmJdError(err) || 'Không thể xóa bản nháp JD.')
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
    form.employment_type &&
    form.work_mode &&
    (form.work_mode === 'REMOTE' || form.work_location.trim()),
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
            <h2 id="jd-dialog-title">
              {!initial
                ? 'Tạo yêu cầu tuyển dụng'
                : editable
                  ? 'Hoàn thiện bản nháp'
                  : 'Chi tiết yêu cầu tuyển dụng'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            disabled={busy}
            onClick={close}
          >
            ✕
          </button>
        </header>
        <form onSubmit={handleSave} className="jd-editor-form">
          <div className="jd-dialog-content">
            {initial && (
              <div className="jd-editor-heading">
                <span
                  className={`jd-status ${
                    editable
                      ? 'draft'
                      : initial.status === 'REJECTED'
                        ? 'rejected'
                        : 'sent'
                  }`}
                >
                  {jdLabels[initial.status]}
                </span>
                <small>Cập nhật {formatDate(initial.updated_at)}</small>
              </div>
            )}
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
                jd={
                  initial
                    ? {
                        ...initial,
                        employment_type: form.employment_type || null,
                        work_mode: form.work_mode || null,
                        work_location: form.work_location.trim() || null,
                      }
                    : undefined
                }
                draft={{ ...form, skills: parseSkillText(form.skills) }}
                status={initial ? jdLabels[initial.status] : ''}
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
                      Kỹ năng cần có <em>*</em>
                      <textarea
                        rows={6}
                        maxLength={10000}
                        value={form.skills}
                        disabled={!editable || busy}
                        onChange={(e) => set('skills', e.target.value)}
                        placeholder="Mỗi kỹ năng 1 dòng hoặc ngăn cách bằng dấu phẩy (VD: Python, FastAPI, PostgreSQL...)"
                      />
                    </label>
                    <label className="jd-months">
                      Kinh nghiệm tối thiểu (năm)
                      <input
                        inputMode="decimal"
                        type="number"
                        min="0"
                        step="0.5"
                        value={form.years}
                        disabled={!editable || busy}
                        onChange={(e) => set('years', e.target.value)}
                        onBlur={() => {
                          if (form.years.trim() !== '') {
                            const num = Number(form.years)
                            if (!Number.isNaN(num) && num >= 0) {
                              set('years', roundToHalfYear(num).toString())
                            }
                          }
                        }}
                        placeholder="Ví dụ: 1 hoặc 2.5 (Không bắt buộc)"
                      />
                    </label>
                  </section>
                  <section>
                    <h3>
                      <span>04</span> Điều kiện làm việc
                    </h3>
                    <div className="jd-two-fields">
                      <label>
                        Loại hình công việc <em>*</em>
                        <select
                          value={form.employment_type}
                          disabled={!editable || busy}
                          onChange={(e) =>
                            set('employment_type', e.target.value)
                          }
                        >
                          <option value="">Chọn loại hình...</option>
                          {Object.entries(EMPLOYMENT_TYPE_LABELS).map(
                            ([val, label]) => (
                              <option key={val} value={val}>
                                {label}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                      <label>
                        Hình thức làm việc <em>*</em>
                        <select
                          value={form.work_mode}
                          disabled={!editable || busy}
                          onChange={(e) => set('work_mode', e.target.value)}
                        >
                          <option value="">Chọn hình thức...</option>
                          {Object.entries(WORK_MODE_LABELS).map(
                            ([val, label]) => (
                              <option key={val} value={val}>
                                {label}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                    </div>
                    <label>
                      Địa điểm làm việc
                      {form.work_mode && form.work_mode !== 'REMOTE' ? (
                        <>
                          {' '}
                          <em>*</em>
                        </>
                      ) : null}
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={form.work_location}
                        disabled={!editable || busy}
                        onChange={(e) => set('work_location', e.target.value)}
                        placeholder="Ví dụ: Tầng 8, Tòa nhà Innovation, 123 Duy Tân, Cầu Giấy, Hà Nội"
                      />
                    </label>
                  </section>
                </div>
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
          <footer className="jd-dialog-footer">
            <ExportJdPdfButton jd={initial} />
            {initial && editable && (
              <button
                type="button"
                className="jd-delete-button"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
              >
                {remove.isPending ? 'Đang xóa...' : 'Xóa bản nháp'}
              </button>
            )}
            <span>
              {editable
                ? dirty
                  ? initial
                    ? 'Có thay đổi chưa lưu (vui lòng lưu trước khi gửi)'
                    : 'Chưa lưu bản nháp'
                  : initial
                    ? 'Đã lưu bản nháp'
                    : ''
                : ''}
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
                    title={
                      !complete
                        ? 'Điền đầy đủ Vị trí, Cấp bậc, Mô tả, Kỹ năng và Điều kiện làm việc để gửi HR Manager'
                        : undefined
                    }
                    disabled={busy || !complete}
                    onClick={() => {
                      const payload = buildInput()
                      if (!payload) return
                      setConfirmSend(true)
                    }}
                  >
                    {send.isPending ? 'Đang gửi...' : 'Gửi HR Manager ↗'}
                  </button>
                </>
              )}
            </div>
          </footer>
        </form>
      </section>

      {/* Confirmation Modals */}
      <ConfirmModal
        isOpen={confirmSend}
        title="Xác nhận gửi JD cho HR Manager"
        description="Nội dung chuyên môn sẽ không thể chỉnh sửa sau khi gửi. Bạn có chắc chắn muốn gửi bản JD này cho HR Manager tiếp tục xử lý?"
        confirmText="Xác nhận gửi ↗"
        cancelText="Quay lại"
        variant="primary"
        isLoading={send.isPending}
        onConfirm={() => send.mutate()}
        onClose={() => setConfirmSend(false)}
      />

      <ConfirmModal
        isOpen={confirmDelete}
        title="Xác nhận xóa bản nháp JD"
        description="Nội dung đã lưu và các thay đổi chưa lưu sẽ bị xóa vĩnh viễn và không thể hoàn tác. Bạn có chắc chắn muốn xóa bản nháp này?"
        confirmText="Xác nhận xóa"
        cancelText="Hủy bỏ"
        variant="danger"
        isLoading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setConfirmDelete(false)}
      />
    </div>
  )
}
