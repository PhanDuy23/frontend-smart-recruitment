import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  hrManagerJdApi,
  type RecruitmentInfo,
} from '@/infrastructure/services/hrManagerJdApi'
import { hmJdError } from '@/infrastructure/services/hmJdApi'
import { recruitmentSessionsApi } from '@/infrastructure/services/recruitmentSessionsApi'
import type { HmJd } from '@/domain/models/HmJd'
import JdDocument from './JdDocument'
import ExportJdPdfButton from './ExportJdPdfButton'
import { toast } from 'sonner'
import { RejectJdModal } from './RejectJdModal'
import {
  SCORING_WEIGHT_FIELDS,
  degreeLabels,
  formatExperienceRange,
  formatJdDate as date,
  jdFieldLabels as labels,
  jdLabels,
  jdValueLabels as valueLabels,
  languageMinLevelLabels,
  languageRequirementTypeLabels,
  proficiencyLabels,
  technicalFocusLabels,
} from '../constants'
import '../jd.css'
import '../jd-manager.css'

export function HrManagerJdDialog({
  id,
  onClose,
}: {
  id: string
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
      key={`${id}:${query.data.updated_at}:${query.data.status}`}
      jd={query.data}
      onClose={onClose}
    />
  )
}

function ManagerEditor({ jd, onClose }: { jd: HmJd; onClose: () => void }) {
  const navigate = useNavigate()
  const cache = useQueryClient()
  const panel = useRef<HTMLElement>(null)
  const isRejected = jd.status === 'REJECTED'
  const isRequestedChanges = jd.status === 'REQUESTED_CHANGES'
  const isCompleted = jd.status === 'COMPLETED'
  const isApproved = jd.status === 'APPROVED'
  const editable = jd.status === 'PENDING_COMPLETION'
  const canReject =
    jd.status === 'PENDING_COMPLETION' || jd.status === 'COMPLETED'
  const canApprove = isCompleted

  const initial = {
    benefits: jd.benefits || '',
    contact_email: jd.contact_info?.contact_email || jd.contact_email || '',
    contact_phone: jd.contact_info?.contact_phone || jd.contact_phone || '',
    application_instructions:
      jd.contact_info?.application_instructions ||
      jd.application_instructions ||
      '',
  }
  const [form, setForm] = useState(initial)
  const [tab, setTab] = useState<'form' | 'preview' | 'history'>(
    editable ? 'form' : 'preview',
  )
  const [historyPage, setHistoryPage] = useState(1)
  const [localError, setLocalError] = useState('')
  const [assignedHrId, setAssignedHrId] = useState('')

  // Rejection / Request changes state
  const [rejecting, setRejecting] = useState(false)
  const [rejectMode, setRejectMode] = useState<
    'REJECTED' | 'REQUESTED_CHANGES'
  >('REJECTED')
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
    queryFn: ({ signal }) =>
      hrManagerJdApi.history(jd.id, historyPage, signal),
    enabled: tab === 'history',
    retry: false,
  })

  const saved = (updated: HmJd) => {
    cache.setQueryData(['hrm-jd', jd.id], updated)
    cache.setQueryData(['hm-jd', jd.id], updated)
    void cache.invalidateQueries({ queryKey: ['hrm-jds'] })
    void cache.invalidateQueries({ queryKey: ['hm-jds'] })
    void cache.invalidateQueries({ queryKey: ['hrm-jd-history', jd.id] })
    void cache.invalidateQueries({ queryKey: ['hrm-jd-session-summaries'] })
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
      contact_email: form.contact_email.trim() || null,
      contact_phone: form.contact_phone.trim() || null,
      application_instructions: form.application_instructions.trim() || null,
    }
  }

  const save = useMutation({
    mutationFn: async (body: RecruitmentInfo) => {
      const updated = await hrManagerJdApi.update(jd.id, body)
      const mustHaveCount =
        updated.skills_config?.must_have_skills?.length ?? 0
      const empType =
        updated.workplace?.employment_type ?? updated.employment_type
      const workMode = updated.workplace?.work_mode ?? updated.work_mode
      const workLocation =
        updated.workplace?.work_location ?? updated.work_location
      const contactEmail =
        updated.contact_info?.contact_email ?? updated.contact_email
      const appInstructions =
        updated.contact_info?.application_instructions ??
        updated.application_instructions

      const isCompleteReady = Boolean(
        updated.status === 'PENDING_COMPLETION' &&
          updated.role?.trim() &&
          updated.level?.trim() &&
          updated.description?.trim() &&
          mustHaveCount > 0 &&
          updated.benefits?.trim() &&
          empType &&
          workMode &&
          (workMode === 'REMOTE' || workLocation?.trim()) &&
          contactEmail?.trim() &&
          appInstructions?.trim(),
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

  const approve = useMutation({
    mutationFn: () => hrManagerJdApi.approve(jd.id),
    retry: false,
    onSuccess: (updated) => {
      saved(updated)
      toast.success('Đã phê duyệt JD thành công!')
    },
    onError: (err: any) => {
      toast.error(hmJdError(err) || 'Không thể phê duyệt JD.')
    },
  })

  const publishSession = useMutation({
    mutationFn: async () => {
      if (editable) {
        const body = buildBody()
        if (!body) throw new Error('Thông tin tuyển dụng chưa hợp lệ.')
        await hrManagerJdApi.update(jd.id, body)
        const completedJd = await hrManagerJdApi.complete(jd.id)
        saved(completedJd)
      }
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
      void cache.invalidateQueries({ queryKey: ['rs-options'] })
      void cache.invalidateQueries({ queryKey: ['hrm-jd-session-summaries'] })
      toast.success(
        `Đã tạo phiên tuyển dụng #${createdSession.intake_code || jd.role} thành công!`,
      )
      onClose()
      void navigate({ to: '/recruitment-sessions' })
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
    approve.isPending ||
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

  const empType = jd.workplace?.employment_type ?? jd.employment_type
  const workMode = jd.workplace?.work_mode ?? jd.work_mode
  const workLocation = jd.workplace?.work_location ?? jd.work_location
  const mustHaveSkills = jd.skills_config?.must_have_skills || []
  const niceToHaveSkills = jd.skills_config?.nice_to_have_skills || []
  const minExp =
    jd.experience_range?.min_experience_months ?? jd.min_experience_months
  const maxExp =
    jd.experience_range?.max_experience_months ?? jd.max_experience_months

  const hasWorkplace = Boolean(
    empType && workMode && (workMode === 'REMOTE' || workLocation?.trim()),
  )
  const hasMustHaveSkills = mustHaveSkills.length > 0
  const hasHmRequired = Boolean(
    jd.role?.trim() &&
      jd.level?.trim() &&
      jd.description?.trim() &&
      hasWorkplace &&
      hasMustHaveSkills,
  )
  const ready = Boolean(
    hasHmRequired &&
      form.benefits.trim() &&
      form.contact_email.trim() &&
      form.application_instructions.trim(),
  )

  const preview: HmJd = {
    ...jd,
    benefits: form.benefits.trim() || null,
    contact_email: form.contact_email.trim() || null,
    contact_phone: form.contact_phone.trim() || null,
    application_instructions: form.application_instructions.trim() || null,
    contact_info: {
      contact_email: form.contact_email.trim() || null,
      contact_phone: form.contact_phone.trim() || null,
      application_instructions: form.application_instructions.trim() || null,
    },
  }
  const hrsList = sessionOptions.data?.hrs || []
  const statusLabel = jdLabels[jd.status] || jd.status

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
            <p className="ws-eyebrow">HR MANAGER / HOÀN THIỆN & DUYỆT JD</p>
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

            {isRequestedChanges && (
              <div
                className="mb-4 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-amber-900 dark:text-amber-200"
                role="alert"
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <span>⚠</span>
                  <span>
                    Đã gửi yêu cầu chỉnh sửa — đang chờ Hiring Manager cập nhật
                    và gửi lại
                  </span>
                </div>
                {jd.reason && (
                  <p className="mt-1.5 text-xs leading-relaxed whitespace-pre-line text-amber-800 dark:text-amber-300">
                    {jd.reason}
                  </p>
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
                  description: jd.description,
                  min_experience_months: minExp,
                  max_experience_months: maxExp,
                  must_have_skills: mustHaveSkills,
                  nice_to_have_skills: niceToHaveSkills,
                  domains: jd.domains,
                  technical_focus: jd.technical_focus,
                  education: jd.education,
                  languages: jd.languages,
                  certifications: jd.certifications,
                  employment_type: empType,
                  work_mode: workMode,
                  work_location: workLocation,
                }}
                status={statusLabel}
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
                            {event.actor_name || 'Hệ thống'} ·{' '}
                            {date(event.created_at)}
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
                  {/* 01. Điều kiện làm việc (read-only từ HM) */}
                  <section>
                    <h3>
                      <span>01</span> Điều kiện làm việc (từ Hiring Manager)
                    </h3>
                    {(!hasWorkplace || !hasMustHaveSkills) && (
                      <div
                        role="alert"
                        className="jd-error"
                        style={{ marginBottom: '12px' }}
                      >
                        Hiring Manager chưa điền đủ thông tin bắt buộc (
                        {[
                          !hasWorkplace &&
                            'Loại hình / Hình thức / Địa điểm làm việc',
                          !hasMustHaveSkills && 'Ít nhất 1 kỹ năng bắt buộc',
                        ]
                          .filter(Boolean)
                          .join(', ')}
                        ). Hãy bấm <strong>Yêu cầu chỉnh sửa</strong> để Hiring
                        Manager bổ sung trước khi hoàn thiện.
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
                            (empType && valueLabels[empType]) ||
                            empType ||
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
                            (workMode && valueLabels[workMode]) ||
                            workMode ||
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
                        value={workLocation || 'Chưa thiết lập'}
                      />
                    </label>
                  </section>

                  {/* 02. Quyền lợi & đãi ngộ */}
                  <section>
                    <h3>
                      <span>02</span> Quyền lợi & đãi ngộ
                    </h3>
                    <label>
                      Quyền lợi dành cho ứng viên <em>*</em>
                      <textarea
                        rows={6}
                        maxLength={20000}
                        value={form.benefits}
                        disabled={!editable || busy}
                        onChange={(e) => set('benefits', e.target.value)}
                        placeholder="Bảo hiểm, thưởng tháng 13, nghỉ phép, đào tạo và các chính sách đãi ngộ..."
                      />
                    </label>
                  </section>

                  {/* 03. Tiếp nhận hồ sơ & Liên hệ */}
                  <section>
                    <h3>
                      <span>03</span> Tiếp nhận hồ sơ & Liên hệ
                    </h3>
                    <div className="jd-two-fields">
                      <label>
                        Email liên hệ <em>*</em>
                        <input
                          type="email"
                          maxLength={255}
                          value={form.contact_email}
                          disabled={!editable || busy}
                          onChange={(e) => set('contact_email', e.target.value)}
                          placeholder="Ví dụ: hr@company.com"
                        />
                      </label>
                      <label>
                        Số điện thoại liên hệ (tuỳ chọn)
                        <input
                          type="tel"
                          maxLength={30}
                          value={form.contact_phone}
                          disabled={!editable || busy}
                          onChange={(e) => set('contact_phone', e.target.value)}
                          placeholder="Ví dụ: +84 912 345 678"
                        />
                      </label>
                    </div>
                    <label>
                      Hướng dẫn ứng tuyển <em>*</em>
                      <textarea
                        rows={3}
                        maxLength={10000}
                        value={form.application_instructions}
                        disabled={!editable || busy}
                        onChange={(e) =>
                          set('application_instructions', e.target.value)
                        }
                        placeholder="Hướng dẫn ứng viên cách gửi CV..."
                      />
                    </label>
                  </section>
                </div>

                {/* Right-hand HM Summary Card (Full JD v2 Read-only View) */}
                <aside className="jd-editor-aside hrm-editor-aside">
                  <div className="hrm-hm-card">
                    <div className="hrm-hm-card-header">
                      <div>
                        <p className="ws-eyebrow">THÔNG TIN TỪ HM (JD V2)</p>
                        <h3 className="hrm-hm-title">{jd.role}</h3>
                      </div>
                      <div className="hrm-hm-badges">
                        {jd.level && (
                          <span className="hrm-badge level">{jd.level}</span>
                        )}
                        <span className="hrm-badge exp">
                          {formatExperienceRange(
                            minExp,
                            maxExp,
                            'Kinh nghiệm theo JD',
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Must-have skills */}
                    <div className="hrm-hm-section">
                      <h4>Kỹ năng bắt buộc ({mustHaveSkills.length})</h4>
                      <div className="hrm-hm-skills">
                        {mustHaveSkills.length > 0 ? (
                          mustHaveSkills.map((skill, idx) => (
                            <span
                              key={`${skill.canonical}-${idx}`}
                              className="hrm-hm-skill-tag"
                              title={`canonical: ${skill.canonical}`}
                            >
                              {skill.name}
                              {skill.min_proficiency
                                ? ` · ${proficiencyLabels[skill.min_proficiency]}`
                                : ''}
                            </span>
                          ))
                        ) : (
                          <span className="hrm-empty-hint">
                            Chưa có kỹ năng bắt buộc
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Nice-to-have skills */}
                    {niceToHaveSkills.length > 0 && (
                      <div className="hrm-hm-section">
                        <h4>Kỹ năng ưu tiên ({niceToHaveSkills.length})</h4>
                        <div className="hrm-hm-skills">
                          {niceToHaveSkills.map((skill, idx) => (
                            <span
                              key={`${skill.canonical}-${idx}`}
                              className="hrm-hm-skill-tag opacity-80"
                            >
                              {skill.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Domains & Technical focus */}
                    {(jd.domains.length > 0 ||
                      jd.technical_focus.length > 0) && (
                      <div className="hrm-hm-section">
                        <h4>Lĩnh vực & Trọng tâm kỹ thuật</h4>
                        <div className="flex flex-wrap gap-1.5">
                          {jd.domains.map((d) => (
                            <span
                              key={d}
                              className="rounded-full bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300"
                            >
                              {d}
                            </span>
                          ))}
                          {jd.technical_focus.map((tf) => (
                            <span
                              key={tf}
                              className="rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300"
                            >
                              {technicalFocusLabels[tf] || tf}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Education / Languages / Certifications */}
                    {(jd.education.required_degree !== 'none' ||
                      jd.education.preferred_majors.length > 0 ||
                      jd.languages.length > 0 ||
                      jd.certifications.required.length > 0 ||
                      jd.certifications.preferred.length > 0) && (
                      <div className="hrm-hm-section space-y-1.5 text-xs">
                        <h4>Học vấn, Ngoại ngữ & Chứng chỉ</h4>
                        {jd.education.required_degree !== 'none' && (
                          <p className="text-slate-700 dark:text-slate-300">
                            <strong>Bằng cấp:</strong>{' '}
                            {degreeLabels[jd.education.required_degree]}
                            {jd.education.is_strict ? ' (Bắt buộc)' : ''}
                          </p>
                        )}
                        {jd.education.preferred_majors.length > 0 && (
                          <p className="text-slate-700 dark:text-slate-300">
                            <strong>Chuyên ngành:</strong>{' '}
                            {jd.education.preferred_majors.join(', ')}
                          </p>
                        )}
                        {jd.languages.length > 0 && (
                          <div className="space-y-0.5">
                            <strong className="text-slate-700 dark:text-slate-300">
                              Ngoại ngữ:
                            </strong>
                            {jd.languages.map((l, i) => (
                              <p
                                key={i}
                                className="text-slate-600 dark:text-slate-400 pl-2"
                              >
                                • {l.language} (
                                {languageRequirementTypeLabels[
                                  l.requirement_type
                                ] || l.requirement_type}
                                {l.min_level
                                  ? ` · ${languageMinLevelLabels[l.min_level as keyof typeof languageMinLevelLabels] || l.min_level}`
                                  : ''}
                                )
                              </p>
                            ))}
                          </div>
                        )}
                        {jd.certifications.required.length > 0 && (
                          <p className="text-slate-700 dark:text-slate-300">
                            <strong>Chứng chỉ bắt buộc:</strong>{' '}
                            {jd.certifications.required.join(', ')}
                          </p>
                        )}
                        {jd.certifications.preferred.length > 0 && (
                          <p className="text-slate-700 dark:text-slate-300">
                            <strong>Chứng chỉ ưu tiên:</strong>{' '}
                            {jd.certifications.preferred.join(', ')}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Scoring weights */}
                    <div className="hrm-hm-section">
                      <h4>Trọng số chấm điểm AI</h4>
                      <div className="flex flex-wrap gap-1.5">
                        {SCORING_WEIGHT_FIELDS.map(({ key, label }) => (
                          <span
                            key={key}
                            className="rounded-md bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300"
                          >
                            {label}:{' '}
                            <strong>
                              {Math.round(
                                (jd.scoring_weights?.[key] ?? 0) * 100,
                              )}
                              %
                            </strong>
                          </span>
                        ))}
                      </div>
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
            approve.error ||
            publishSession.error) && (
            <div
              role="alert"
              className="jd-error"
              style={{ margin: '8px 30px 0' }}
            >
              {localError ||
                hmJdError(save.error || approve.error || publishSession.error)}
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
              {isRejected
                ? 'Yêu cầu JD đã bị từ chối'
                : isRequestedChanges
                  ? 'Đang chờ Hiring Manager chỉnh sửa lại'
                  : dirty
                    ? 'Có thay đổi chưa lưu'
                    : isApproved
                      ? 'JD đã phê duyệt — Sẵn sàng đăng phiên tuyển dụng'
                      : ready
                        ? 'Đã đủ thông tin bắt buộc — Sẵn sàng phê duyệt / đăng phiên'
                        : editable
                          ? 'Điền đủ các mục * để hoàn thiện JD'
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
                  disabled={busy || (!dirty && !ready) || tab !== 'form'}
                >
                  {save.isPending ? 'Đang lưu...' : 'Lưu thông tin'}
                </button>
              )}
              {canApprove && (
                <button
                  type="button"
                  className="ws-button secondary"
                  disabled={busy}
                  onClick={() => approve.mutate()}
                >
                  {approve.isPending ? 'Đang duyệt...' : '✓ Phê duyệt JD'}
                </button>
              )}
              {ready && !isRejected && !isRequestedChanges && (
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
                    {publishSession.isPending
                      ? 'Đang đăng phiên...'
                      : 'Đăng phiên ↗'}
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
          rejectMode === 'REQUESTED_CHANGES'
            ? 'Gửi yêu cầu chỉnh sửa'
            : undefined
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
