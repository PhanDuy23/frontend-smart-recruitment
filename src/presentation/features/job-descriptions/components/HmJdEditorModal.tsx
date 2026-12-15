import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { hmJdApi, hmJdError } from '@/infrastructure/services/hmJdApi'
import type {
  EmploymentType,
  HmJd,
  HmJdInput,
  SkillProficiency,
  WorkMode,
} from '@/domain/models/HmJd'
import { getRolePermissions } from '@/shared/permissions'
import { monthsToYearsInput, yearsToMonths } from '@/shared/experience'
import ExportJdPdfButton from './ExportJdPdfButton'
import { toast } from 'sonner'
import { ConfirmModal } from '@/presentation/components/modal/ConfirmModal'
import { toCanonicalSkill } from '../constants'
import {
  buildBaseline,
  splitTokens,
  type FormState,
  type ModalTab,
} from './hm-jd/HmJdFormHelpers'
import { HmJdBasicTab } from './hm-jd/HmJdBasicTab'
import { HmJdExpertiseTab } from './hm-jd/HmJdExpertiseTab'
import { HmJdDocumentTab } from './hm-jd/HmJdDocumentTab'
import '../jd.css'

const isHm = (role?: string) => getRolePermissions(role).isHiringManager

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
  const baseline = buildBaseline(initial)
  const [form, setForm] = useState<FormState>(baseline)
  const [localError, setLocalError] = useState('')
  const [confirmSend, setConfirmSend] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Track which description was already parsed by AI (or already saved with expertise)
  const initialHasExpertise = Boolean(
    initial &&
      ((initial.skills_config?.must_have_skills?.length || 0) > 0 ||
        (initial.domains?.length || 0) > 0 ||
        (initial.technical_focus?.length || 0) > 0),
  )
  const [lastParsedDesc, setLastParsedDesc] = useState<string>(
    initialHasExpertise ? (initial?.description || '').trim() : '',
  )
  const [hasAiExtracted, setHasAiExtracted] = useState(false)

  // Quick-add input buffers
  const [mustSkillDraft, setMustSkillDraft] = useState('')
  const [mustProfDraft, setMustProfDraft] = useState<SkillProficiency>('basic')
  const [niceSkillDraft, setNiceSkillDraft] = useState('')
  const [majorDraft, setMajorDraft] = useState('')
  const [certReqDraft, setCertReqDraft] = useState('')
  const [certPrefDraft, setCertPrefDraft] = useState('')

  const [view, setView] = useState<ModalTab>(
    initial &&
      initial.status !== 'DRAFT' &&
      initial.status !== 'REQUESTED_CHANGES'
      ? 'document'
      : 'basic',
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
    const minMonths = yearsToMonths(form.minYears)
    const maxMonths = yearsToMonths(form.maxYears)
    if (!form.role.trim()) {
      setLocalError('Nhập tên vị trí tuyển dụng.')
      setView('basic')
      return null
    }
    if (form.minYears.trim() !== '' && minMonths === null) {
      setLocalError('Kinh nghiệm tối thiểu phải là số năm hợp lệ (không âm).')
      setView('expertise')
      return null
    }
    if (form.maxYears.trim() !== '' && maxMonths === null) {
      setLocalError('Kinh nghiệm tối đa phải là số năm hợp lệ (không âm).')
      setView('expertise')
      return null
    }
    if (minMonths !== null && maxMonths !== null && maxMonths < minMonths) {
      setLocalError(
        'Kinh nghiệm tối đa phải lớn hơn hoặc bằng kinh nghiệm tối thiểu.',
      )
      setView('expertise')
      return null
    }
    if (form.must_have_skills.length > 100) {
      setLocalError('Kỹ năng bắt buộc tối đa 100 mục.')
      setView('expertise')
      return null
    }
    if (form.nice_to_have_skills.length > 100) {
      setLocalError('Kỹ năng ưu tiên tối đa 100 mục.')
      setView('expertise')
      return null
    }
    if (form.domains.length > 20) {
      setLocalError('Lĩnh vực (domains) tối đa 20 mục.')
      setView('expertise')
      return null
    }
    if (form.technical_focus.length > 30) {
      setLocalError('Trọng tâm kỹ thuật tối đa 30 mục.')
      setView('expertise')
      return null
    }

    return {
      role: form.role.trim(),
      level: form.level.trim(),
      workplace: {
        employment_type: (form.employment_type || null) as EmploymentType | null,
        work_mode: (form.work_mode || null) as WorkMode | null,
        work_location: form.work_location.trim() || null,
      },
      experience_range: {
        min_experience_months: minMonths,
        max_experience_months: maxMonths,
      },
      skills_config: {
        must_have_skills: form.must_have_skills.map((s) => ({
          name: s.name.trim(),
          canonical: s.canonical.trim() || toCanonicalSkill(s.name),
          min_proficiency: s.min_proficiency || null,
        })),
        nice_to_have_skills: form.nice_to_have_skills.map((s) => ({
          name: s.name.trim(),
          canonical: s.canonical.trim() || toCanonicalSkill(s.name),
        })),
      },
      domains: form.domains,
      technical_focus: form.technical_focus,
      description: form.description.trim(),
      education: {
        required_degree: form.required_degree,
        preferred_majors: form.preferred_majors,
        is_strict: form.is_strict_education,
      },
      languages: form.languages
        .filter((l) => l.language.trim())
        .map((l) => ({
          language: l.language.trim(),
          requirement_type: l.requirement_type,
          min_level: l.min_level || null,
        })),
      certifications: {
        required: form.cert_required,
        preferred: form.cert_preferred,
      },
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

  const autoFill = useMutation({
    mutationFn: (description: string) => hmJdApi.autoFill(description),
    retry: false,
    onSuccess: (extracted, descriptionSent) => {
      setLastParsedDesc(descriptionSent)
      setHasAiExtracted(true)
      setForm((prev) => ({
        ...prev,
        // Keep values HM already entered in Step 1; only fill if empty
        role: prev.role.trim() ? prev.role : extracted.role || prev.role,
        level: prev.level.trim() ? prev.level : extracted.level || prev.level,
        employment_type:
          prev.employment_type || extracted.workplace?.employment_type || '',
        work_mode: prev.work_mode || extracted.workplace?.work_mode || '',
        work_location: prev.work_location.trim()
          ? prev.work_location
          : extracted.workplace?.work_location || '',
        // Populate Step 2 expertise fields from AI extraction
        minYears:
          extracted.experience_range?.min_experience_months != null
            ? monthsToYearsInput(
                extracted.experience_range.min_experience_months,
              )
            : prev.minYears,
        maxYears:
          extracted.experience_range?.max_experience_months != null
            ? monthsToYearsInput(
                extracted.experience_range.max_experience_months,
              )
            : prev.maxYears,
        must_have_skills:
          extracted.skills_config?.must_have_skills?.length > 0
            ? extracted.skills_config.must_have_skills
            : prev.must_have_skills,
        nice_to_have_skills:
          extracted.skills_config?.nice_to_have_skills?.length > 0
            ? extracted.skills_config.nice_to_have_skills
            : prev.nice_to_have_skills,
        domains:
          extracted.domains?.length > 0 ? extracted.domains : prev.domains,
        technical_focus:
          extracted.technical_focus?.length > 0
            ? extracted.technical_focus
            : prev.technical_focus,
        required_degree:
          extracted.education?.required_degree &&
          extracted.education.required_degree !== 'none'
            ? extracted.education.required_degree
            : prev.required_degree,
        preferred_majors:
          extracted.education?.preferred_majors?.length > 0
            ? extracted.education.preferred_majors
            : prev.preferred_majors,
        is_strict_education:
          extracted.education?.is_strict ?? prev.is_strict_education,
        languages:
          extracted.languages?.length > 0
            ? extracted.languages
            : prev.languages,
        cert_required:
          extracted.certifications?.required?.length > 0
            ? extracted.certifications.required
            : prev.cert_required,
        cert_preferred:
          extracted.certifications?.preferred?.length > 0
            ? extracted.certifications.preferred
            : prev.cert_preferred,
      }))
      toast.success(
        'AI đã phân tích xong thông tin chuyên môn từ mô tả — bạn có thể kiểm tra và chỉnh sửa.',
      )
    },
    onError: (err: any) => {
      toast.error(hmJdError(err) || 'Không thể phân tích JD bằng AI.')
    },
  })

  const busy =
    save.isPending || send.isPending || remove.isPending || autoFill.isPending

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
        else if (confirmDelete) setConfirmDelete(false)
        else close()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const updateField = <K extends keyof FormState>(
    key: K,
    value: FormState[K],
  ) => {
    setForm((f) => ({ ...f, [key]: value }))
    setLocalError('')
  }

  // Transition Step 1 -> Step 2 (auto-runs AI extract if description changed & >= 10 chars)
  const goToExpertiseStep = (forceAutoExtract = false) => {
    setLocalError('')
    setView('expertise')
    const desc = form.description.trim()
    if (
      editable &&
      !autoFill.isPending &&
      desc.length >= 10 &&
      (forceAutoExtract || desc !== lastParsedDesc)
    ) {
      autoFill.mutate(desc)
    }
  }

  // Skill helpers
  const addMustHaveSkills = () => {
    const tokens = splitTokens(mustSkillDraft)
    if (!tokens.length) return
    setForm((prev) => {
      const existingCanon = new Set(
        prev.must_have_skills.map((s) => s.canonical.toLowerCase()),
      )
      const next = [...prev.must_have_skills]
      for (const name of tokens) {
        if (next.length >= 100) break
        const canonical = toCanonicalSkill(name)
        if (!canonical || existingCanon.has(canonical)) continue
        existingCanon.add(canonical)
        next.push({
          name: name.slice(0, 100),
          canonical,
          min_proficiency: (mustProfDraft || null) as SkillProficiency | null,
        })
      }
      return { ...prev, must_have_skills: next }
    })
    setMustSkillDraft('')
  }

  const addNiceToHaveSkills = () => {
    const tokens = splitTokens(niceSkillDraft)
    if (!tokens.length) return
    setForm((prev) => {
      const existingCanon = new Set(
        prev.nice_to_have_skills.map((s) => s.canonical.toLowerCase()),
      )
      const next = [...prev.nice_to_have_skills]
      for (const name of tokens) {
        if (next.length >= 100) break
        const canonical = toCanonicalSkill(name)
        if (!canonical || existingCanon.has(canonical)) continue
        existingCanon.add(canonical)
        next.push({ name: name.slice(0, 100), canonical })
      }
      return { ...prev, nice_to_have_skills: next }
    })
    setNiceSkillDraft('')
  }

  const addStringTags = (
    key: 'domains' | 'preferred_majors' | 'cert_required' | 'cert_preferred',
    raw: string,
    max: number,
    clear: () => void,
  ) => {
    const tokens = splitTokens(raw)
    if (!tokens.length) return
    setForm((prev) => {
      const existing = new Set(prev[key].map((x) => x.toLowerCase()))
      const next = [...prev[key]]
      for (const item of tokens) {
        if (next.length >= max) break
        if (existing.has(item.toLowerCase())) continue
        existing.add(item.toLowerCase())
        next.push(item)
      }
      return { ...prev, [key]: next }
    })
    clear()
  }

  const toggleTechnicalFocus = (val: string) => {
    setForm((prev) => {
      const exists = prev.technical_focus.includes(val)
      if (exists) {
        return {
          ...prev,
          technical_focus: prev.technical_focus.filter((t) => t !== val),
        }
      }
      if (prev.technical_focus.length >= 30) return prev
      return { ...prev, technical_focus: [...prev.technical_focus, val] }
    })
  }

  const handleSave = (event: FormEvent) => {
    event.preventDefault()
    const payload = buildInput()
    if (!payload) return
    save.mutate(payload)
  }

  const basicStepReady = Boolean(
    form.role.trim() &&
      form.level.trim() &&
      form.description.trim() &&
      form.employment_type &&
      form.work_mode &&
      (form.work_mode === 'REMOTE' || form.work_location.trim()),
  )

  const complete = Boolean(basicStepReady && form.must_have_skills.length > 0)

  const previewMinMonths = yearsToMonths(form.minYears)
  const previewMaxMonths = yearsToMonths(form.maxYears)
  const descTrimmed = form.description.trim()
  const needsAiParse =
    editable && descTrimmed.length >= 10 && descTrimmed !== lastParsedDesc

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
                  ? 'Chỉnh sửa yêu cầu tuyển dụng'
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

            {initial?.status === 'REQUESTED_CHANGES' && (
              <div
                className="mb-4 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-amber-900 dark:text-amber-200"
                role="alert"
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <span>⚠</span>
                  <span>
                    HR Manager yêu cầu chỉnh sửa lại JD trước khi tiếp tục
                  </span>
                </div>
                {initial.reason && (
                  <p className="mt-1.5 text-xs leading-relaxed whitespace-pre-line text-amber-800 dark:text-amber-300">
                    {initial.reason}
                  </p>
                )}
              </div>
            )}

            {/* 2-Step Tabs + Preview */}
            <div
              className="jd-view-tabs"
              role="group"
              aria-label="Các bước nhập thông tin JD"
            >
              <button
                type="button"
                className={view === 'basic' ? 'active' : ''}
                onClick={() => setView('basic')}
              >
                1. Thông tin cơ bản
              </button>
              <button
                type="button"
                className={view === 'expertise' ? 'active' : ''}
                onClick={() => goToExpertiseStep(false)}
              >
                2. Thông tin chuyên môn
                {form.must_have_skills.length > 0 && (
                  <span className="ml-1.5 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    {form.must_have_skills.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                className={view === 'document' ? 'active' : ''}
                onClick={() => setView('document')}
              >
                Xem trước bản JD
              </button>
            </div>

            {/* TAB 3: DOCUMENT PREVIEW */}
            {view === 'document' ? (
              <HmJdDocumentTab
                initial={initial}
                form={form}
                previewMinMonths={previewMinMonths}
                previewMaxMonths={previewMaxMonths}
              />
            ) : view === 'basic' ? (
              /* TAB 1 (STEP 1): THÔNG TIN CƠ BẢN */
              <HmJdBasicTab
                form={form}
                editable={editable}
                busy={busy}
                updateField={updateField}
              />
            ) : (
              /* TAB 2 (STEP 2): THÔNG TIN CHUYÊN MÔN (AI PARSED + EDITABLE) */
              <HmJdExpertiseTab
                form={form}
                setForm={setForm}
                updateField={updateField}
                editable={editable}
                busy={busy}
                isAutoFilling={autoFill.isPending}
                hasAiExtracted={hasAiExtracted}
                descTrimmed={descTrimmed}
                mustSkillDraft={mustSkillDraft}
                setMustSkillDraft={setMustSkillDraft}
                mustProfDraft={mustProfDraft}
                setMustProfDraft={setMustProfDraft}
                niceSkillDraft={niceSkillDraft}
                setNiceSkillDraft={setNiceSkillDraft}
                majorDraft={majorDraft}
                setMajorDraft={setMajorDraft}
                certReqDraft={certReqDraft}
                setCertReqDraft={setCertReqDraft}
                certPrefDraft={certPrefDraft}
                setCertPrefDraft={setCertPrefDraft}
                onAutoFill={(desc) => autoFill.mutate(desc)}
                addMustHaveSkills={addMustHaveSkills}
                addNiceToHaveSkills={addNiceToHaveSkills}
                addStringTags={addStringTags}
                toggleTechnicalFocus={toggleTechnicalFocus}
              />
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
            {initial && initial.status === 'DRAFT' && (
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
                ? autoFill.isPending
                  ? 'AI đang phân tích mô tả...'
                  : dirty
                    ? initial
                      ? 'Có thay đổi chưa lưu'
                      : 'Chưa lưu bản nháp'
                    : initial
                      ? 'Đã lưu bản nháp'
                      : ''
                : ''}
            </span>
            <div>
              {editable && view === 'expertise' ? (
                <button
                  type="button"
                  className="ws-button secondary"
                  disabled={busy}
                  onClick={() => setView('basic')}
                >
                  ← Quay lại
                </button>
              ) : (
                <button
                  type="button"
                  className="ws-button secondary"
                  disabled={busy}
                  onClick={close}
                >
                  Đóng
                </button>
              )}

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

                  {view === 'basic' ? (
                    <button
                      type="button"
                      className="ws-button"
                      disabled={busy}
                      onClick={() => goToExpertiseStep(false)}
                    >
                      {needsAiParse
                        ? 'Tiếp tục & Phân tích AI →'
                        : 'Tiếp tục →'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ws-button"
                      title={
                        !complete
                          ? 'Điền đầy đủ Vị trí, Cấp bậc, Mô tả, Điều kiện làm việc (Bước 1) và ít nhất 1 Kỹ năng bắt buộc (Bước 2) để gửi HR Manager'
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
                  )}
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
        description="Nội dung chuyên môn sẽ không thể chỉnh sửa sau khi gửi trừ khi HR Manager yêu cầu chỉnh sửa lại. Bạn có chắc chắn muốn gửi bản JD này?"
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
