import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { hmJdApi, hmJdError } from '@/infrastructure/services/hmJdApi'
import type {
  EmploymentType,
  HmJd,
  HmJdInput,
  LanguageRequirementDTO,
  LanguageRequirementType,
  MustHaveSkillDTO,
  NiceToHaveSkillDTO,
  RequiredDegree,
  SkillProficiency,
  WorkMode,
} from '@/domain/models/HmJd'
import { getRolePermissions } from '@/shared/permissions'
import {
  monthsToYearsInput,
  roundToHalfYear,
  yearsToMonths,
} from '@/shared/experience'
import JdDocument, { JD_LEVELS } from './JdDocument'
import ExportJdPdfButton from './ExportJdPdfButton'
import { toast } from 'sonner'
import { ConfirmModal } from '@/presentation/components/modal/ConfirmModal'
import {
  COMMON_DOMAIN_SUGGESTIONS,
  TECHNICAL_FOCUS_OPTIONS,
  degreeLabels,
  employmentTypeLabels,
  jdLabels,
  languageMinLevelLabels,
  languageRequirementTypeLabels,
  proficiencyLabels,
  toCanonicalSkill,
  workModeLabels,
} from '../constants'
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

type FormState = {
  role: string
  level: string
  description: string
  minYears: string
  maxYears: string
  employment_type: EmploymentType | ''
  work_mode: WorkMode | ''
  work_location: string
  must_have_skills: MustHaveSkillDTO[]
  nice_to_have_skills: NiceToHaveSkillDTO[]
  domains: string[]
  technical_focus: string[]
  required_degree: RequiredDegree
  preferred_majors: string[]
  is_strict_education: boolean
  languages: LanguageRequirementDTO[]
  cert_required: string[]
  cert_preferred: string[]
}

function buildBaseline(initial?: HmJd): FormState {
  return {
    role: initial?.role || '',
    level: initial?.level || '',
    description: initial?.description || '',
    minYears: monthsToYearsInput(
      initial?.experience_range?.min_experience_months ??
        initial?.min_experience_months,
    ),
    maxYears: monthsToYearsInput(
      initial?.experience_range?.max_experience_months ??
        initial?.max_experience_months,
    ),
    employment_type:
      initial?.workplace?.employment_type ?? initial?.employment_type ?? '',
    work_mode: initial?.workplace?.work_mode ?? initial?.work_mode ?? '',
    work_location:
      initial?.workplace?.work_location ?? initial?.work_location ?? '',
    must_have_skills: initial?.skills_config?.must_have_skills
      ? initial.skills_config.must_have_skills.map((s) => ({ ...s }))
      : [],
    nice_to_have_skills: initial?.skills_config?.nice_to_have_skills
      ? initial.skills_config.nice_to_have_skills.map((s) => ({ ...s }))
      : [],
    domains: [...(initial?.domains || [])],
    technical_focus: [...(initial?.technical_focus || [])],
    required_degree: initial?.education?.required_degree || 'none',
    preferred_majors: [...(initial?.education?.preferred_majors || [])],
    is_strict_education: Boolean(initial?.education?.is_strict),
    languages: initial?.languages
      ? initial.languages.map((l) => ({ ...l }))
      : [],
    cert_required: [...(initial?.certifications?.required || [])],
    cert_preferred: [...(initial?.certifications?.preferred || [])],
  }
}

function splitTokens(raw: string): string[] {
  return raw
    .split(/[,\r\n]+/)
    .map((item) => item.trim().replace(/^[\u2022*-]\s+/, '').trim())
    .filter(Boolean)
}

function TagInputRow({
  value,
  onChange,
  onAdd,
  placeholder,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  onAdd: () => void
  placeholder: string
  disabled: boolean
}) {
  const handleKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      onAdd()
    }
  }
  return (
    <div className="grid grid-cols-[1fr_auto] gap-2 items-center">
      <input
        type="text"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
      />
      <button
        type="button"
        disabled={disabled || !value.trim()}
        onClick={onAdd}
        className="shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-45 whitespace-nowrap"
      >
        + Thêm
      </button>
    </div>
  )
}

type ModalTab = 'basic' | 'expertise' | 'document'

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
  const [domainDraft, setDomainDraft] = useState('')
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
              <JdDocument
                jd={
                  initial
                    ? {
                        ...initial,
                        employment_type:
                          (form.employment_type || null) as EmploymentType | null,
                        work_mode: (form.work_mode || null) as WorkMode | null,
                        work_location: form.work_location.trim() || null,
                        workplace: {
                          employment_type:
                            (form.employment_type || null) as EmploymentType | null,
                          work_mode:
                            (form.work_mode || null) as WorkMode | null,
                          work_location: form.work_location.trim() || null,
                        },
                      }
                    : undefined
                }
                draft={{
                  role: form.role,
                  level: form.level,
                  description: form.description,
                  min_experience_months: previewMinMonths,
                  max_experience_months: previewMaxMonths,
                  must_have_skills: form.must_have_skills,
                  nice_to_have_skills: form.nice_to_have_skills,
                  domains: form.domains,
                  technical_focus: form.technical_focus,
                  education: {
                    required_degree: form.required_degree,
                    preferred_majors: form.preferred_majors,
                    is_strict: form.is_strict_education,
                  },
                  languages: form.languages,
                  certifications: {
                    required: form.cert_required,
                    preferred: form.cert_preferred,
                  },
                  employment_type:
                    (form.employment_type || null) as EmploymentType | null,
                  work_mode: (form.work_mode || null) as WorkMode | null,
                  work_location: form.work_location.trim() || null,
                }}
                status={initial ? jdLabels[initial.status] : 'Bản nháp'}
              />
            ) : view === 'basic' ? (
              /* TAB 1 (STEP 1): THÔNG TIN CƠ BẢN */
              <div className="jd-editor-grid">
                <div className="jd-main-fields">
                  {/* 01. Vị trí & cấp bậc */}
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
                          onChange={(e) => updateField('role', e.target.value)}
                          placeholder="Ví dụ: Backend Developer"
                        />
                      </label>
                      <label>
                        Cấp bậc <em>*</em>
                        <select
                          value={form.level}
                          disabled={!editable || busy}
                          onChange={(e) => updateField('level', e.target.value)}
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

                  {/* 02. Mô tả công việc */}
                  <section>
                    <h3>
                      <span>02</span> Mô tả công việc
                    </h3>
                    <label>
                      Nhiệm vụ, yêu cầu & trách nhiệm <em>*</em>
                      <textarea
                        rows={8}
                        maxLength={20000}
                        value={form.description}
                        disabled={!editable || busy}
                        onChange={(e) =>
                          updateField('description', e.target.value)
                        }
                        placeholder="Nhập hoặc dán mô tả công việc (tối thiểu 10 ký tự). Khi chuyển sang Bước 2, AI sẽ tự động trích xuất kỹ năng, kinh nghiệm, lĩnh vực, học vấn, ngoại ngữ và chứng chỉ để bạn rà soát và chỉnh sửa..."
                      />
                    </label>
                  </section>

                  {/* 03. Điều kiện làm việc */}
                  <section>
                    <h3>
                      <span>03</span> Điều kiện làm việc
                    </h3>
                    <div className="jd-two-fields">
                      <label>
                        Loại hình công việc <em>*</em>
                        <select
                          value={form.employment_type}
                          disabled={!editable || busy}
                          onChange={(e) =>
                            updateField(
                              'employment_type',
                              e.target.value as EmploymentType | '',
                            )
                          }
                        >
                          <option value="">Chọn loại hình...</option>
                          {Object.entries(employmentTypeLabels).map(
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
                          onChange={(e) =>
                            updateField(
                              'work_mode',
                              e.target.value as WorkMode | '',
                            )
                          }
                        >
                          <option value="">Chọn hình thức...</option>
                          {Object.entries(workModeLabels).map(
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
                        onChange={(e) =>
                          updateField('work_location', e.target.value)
                        }
                        placeholder="Ví dụ: Tầng 8, Tòa nhà Innovation, 123 Duy Tân, Cầu Giấy, Hà Nội"
                      />
                    </label>
                  </section>
                </div>
              </div>
            ) : (
              /* TAB 2 (STEP 2): THÔNG TIN CHUYÊN MÔN (AI PARSED + EDITABLE) */
              <div className="jd-editor-grid">
                <div className="jd-main-fields">
                  {/* AI Extraction Status Banner */}
                  {editable && (
                    <div className="mb-5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-xs">
                        {autoFill.isPending ? (
                          <>
                            <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent shrink-0" />
                            <span className="font-semibold text-emerald-800 dark:text-emerald-200">
                              AI đang phân tích mô tả công việc để điền thông tin
                              chuyên môn...
                            </span>
                          </>
                        ) : hasAiExtracted ? (
                          <span className="text-emerald-800 dark:text-emerald-200">
                            <strong>AI đã trích xuất sẵn</strong> các tiêu chí
                            chuyên môn từ mô tả. Bạn có thể kiểm tra và chỉnh sửa
                            trực tiếp bên dưới.
                          </span>
                        ) : descTrimmed.length >= 10 ? (
                          <span className="text-slate-700 dark:text-slate-300">
                            Bạn có thể để AI tự động trích xuất thông tin chuyên
                            môn từ mô tả ở Bước 1 hoặc tự nhập thủ công.
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400">
                            Nhập mô tả công việc (tối thiểu 10 ký tự) ở{' '}
                            <strong>Bước 1</strong> để AI tự động trích xuất
                            thông tin chuyên môn.
                          </span>
                        )}
                      </div>
                      {descTrimmed.length >= 10 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => autoFill.mutate(descTrimmed)}
                          className="shrink-0 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition cursor-pointer disabled:opacity-45"
                        >
                          {autoFill.isPending
                            ? 'Đang phân tích...'
                            : hasAiExtracted
                              ? '↻ Phân tích lại (AI)'
                              : 'Trích xuất từ mô tả (AI)'}
                        </button>
                      )}
                    </div>
                  )}

                  {/* 01. Kỹ năng phân tầng & Khoảng kinh nghiệm */}
                  <section>
                    <h3>
                      <span>01</span> Kỹ năng & kinh nghiệm
                    </h3>

                    {/* Must-have skills */}
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Kỹ năng bắt buộc (Must-have){' '}
                          <em className="text-rose-500 not-italic">*</em>
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {form.must_have_skills.length}/100
                        </span>
                      </div>

                      {editable && (
                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-2 items-center">
                          <input
                            type="text"
                            value={mustSkillDraft}
                            disabled={busy}
                            onChange={(e) => setMustSkillDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addMustHaveSkills()
                              }
                            }}
                            placeholder="VD: Python, FastAPI, PostgreSQL (Enter để thêm)"
                          />
                          <select
                            aria-label="Mức thành thạo tối thiểu"
                            value={mustProfDraft}
                            disabled={busy}
                            onChange={(e) =>
                              setMustProfDraft(
                                e.target.value as SkillProficiency,
                              )
                            }
                          >
                            {Object.entries(proficiencyLabels).map(
                              ([val, label]) => (
                                <option key={val} value={val}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>
                          <button
                            type="button"
                            disabled={busy || !mustSkillDraft.trim()}
                            onClick={addMustHaveSkills}
                            className="shrink-0 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition cursor-pointer disabled:opacity-45 whitespace-nowrap"
                          >
                            + Thêm
                          </button>
                        </div>
                      )}

                      {form.must_have_skills.length > 0 ? (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {form.must_have_skills.map((sk, idx) => (
                            <div
                              key={`${sk.canonical}-${idx}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 px-2.5 py-1 text-xs"
                            >
                              <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                                {sk.name}
                              </span>
                              {editable ? (
                                <select
                                  aria-label={`Mức độ của ${sk.name}`}
                                  value={sk.min_proficiency || ''}
                                  disabled={busy}
                                  onChange={(e) => {
                                    const val = (e.target.value ||
                                      null) as SkillProficiency | null
                                    setForm((prev) => ({
                                      ...prev,
                                      must_have_skills:
                                        prev.must_have_skills.map((item, i) =>
                                          i === idx
                                            ? { ...item, min_proficiency: val }
                                            : item,
                                        ),
                                    }))
                                  }}
                                  style={{ width: 'auto' }}
                                  className="!py-0.5 !px-1.5 !text-[11px] !rounded border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                                >
                                  <option value="">Mọi mức</option>
                                  {Object.entries(proficiencyLabels).map(
                                    ([v, lbl]) => (
                                      <option key={v} value={v}>
                                        {lbl}
                                      </option>
                                    ),
                                  )}
                                </select>
                              ) : (
                                sk.min_proficiency && (
                                  <span className="rounded bg-emerald-200/70 dark:bg-emerald-900/70 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:text-emerald-200">
                                    {proficiencyLabels[sk.min_proficiency]}
                                  </span>
                                )
                              )}
                              {editable && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  aria-label={`Xóa ${sk.name}`}
                                  onClick={() =>
                                    setForm((prev) => ({
                                      ...prev,
                                      must_have_skills:
                                        prev.must_have_skills.filter(
                                          (_, i) => i !== idx,
                                        ),
                                    }))
                                  }
                                  className="text-slate-400 hover:text-rose-500 font-bold leading-none px-0.5 cursor-pointer"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 italic">
                          Chưa thêm kỹ năng bắt buộc nào.
                        </p>
                      )}
                    </div>

                    {/* Nice-to-have skills */}
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Kỹ năng ưu tiên / lợi thế (Nice-to-have)
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {form.nice_to_have_skills.length}/100
                        </span>
                      </div>

                      {editable && (
                        <TagInputRow
                          value={niceSkillDraft}
                          onChange={setNiceSkillDraft}
                          onAdd={addNiceToHaveSkills}
                          disabled={busy}
                          placeholder="VD: Redis, Docker, Kubernetes (Enter để thêm)"
                        />
                      )}

                      {form.nice_to_have_skills.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {form.nice_to_have_skills.map((sk, idx) => (
                            <span
                              key={`${sk.canonical}-${idx}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200"
                            >
                              <span>{sk.name}</span>
                              {editable && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  aria-label={`Xóa ${sk.name}`}
                                  onClick={() =>
                                    setForm((prev) => ({
                                      ...prev,
                                      nice_to_have_skills:
                                        prev.nice_to_have_skills.filter(
                                          (_, i) => i !== idx,
                                        ),
                                    }))
                                  }
                                  className="text-slate-400 hover:text-rose-500 font-bold leading-none cursor-pointer"
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 italic">
                          Không có kỹ năng ưu tiên.
                        </p>
                      )}
                    </div>

                    {/* Experience range (min - max) */}
                    <div className="jd-two-fields">
                      <label>
                        Kinh nghiệm tối thiểu (năm)
                        <input
                          inputMode="decimal"
                          type="number"
                          min="0"
                          step="0.5"
                          value={form.minYears}
                          disabled={!editable || busy}
                          onChange={(e) =>
                            updateField('minYears', e.target.value)
                          }
                          onBlur={() => {
                            if (form.minYears.trim() !== '') {
                              const num = Number(form.minYears)
                              if (!Number.isNaN(num) && num >= 0) {
                                updateField(
                                  'minYears',
                                  roundToHalfYear(num).toString(),
                                )
                              }
                            }
                          }}
                          placeholder="VD: 2 (Không bắt buộc)"
                        />
                      </label>
                      <label>
                        Kinh nghiệm tối đa (năm)
                        <input
                          inputMode="decimal"
                          type="number"
                          min="0"
                          step="0.5"
                          value={form.maxYears}
                          disabled={!editable || busy}
                          onChange={(e) =>
                            updateField('maxYears', e.target.value)
                          }
                          onBlur={() => {
                            if (form.maxYears.trim() !== '') {
                              const num = Number(form.maxYears)
                              if (!Number.isNaN(num) && num >= 0) {
                                updateField(
                                  'maxYears',
                                  roundToHalfYear(num).toString(),
                                )
                              }
                            }
                          }}
                          placeholder="VD: 4 (Không bắt buộc)"
                        />
                      </label>
                    </div>
                  </section>

                  {/* 02. Lĩnh vực & Trọng tâm kỹ thuật */}
                  <section>
                    <h3>
                      <span>02</span> Lĩnh vực & trọng tâm kỹ thuật{' '}
                      <small className="font-normal text-[11px] text-slate-400">
                        (Tùy chọn)
                      </small>
                    </h3>

                    {/* Domains */}
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Lĩnh vực sản phẩm / nghiệp vụ (Domains)
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {form.domains.length}/20
                        </span>
                      </div>

                      {editable && (
                        <>
                          <TagInputRow
                            value={domainDraft}
                            onChange={setDomainDraft}
                            onAdd={() =>
                              addStringTags('domains', domainDraft, 20, () =>
                                setDomainDraft(''),
                              )
                            }
                            disabled={busy}
                            placeholder="VD: Fintech, SaaS, E-commerce..."
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {COMMON_DOMAIN_SUGGESTIONS.filter(
                              (d) =>
                                !form.domains.some(
                                  (x) => x.toLowerCase() === d.toLowerCase(),
                                ),
                            ).map((suggestion) => (
                              <button
                                key={suggestion}
                                type="button"
                                disabled={busy || form.domains.length >= 20}
                                onClick={() =>
                                  addStringTags(
                                    'domains',
                                    suggestion,
                                    20,
                                    () => {},
                                  )
                                }
                                className="rounded-full border border-dashed border-slate-300 dark:border-slate-700 px-2.5 py-0.5 text-[11px] text-slate-500 dark:text-slate-400 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer"
                              >
                                + {suggestion}
                              </button>
                            ))}
                          </div>
                        </>
                      )}

                      {form.domains.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {form.domains.map((domain, idx) => (
                            <span
                              key={`${domain}-${idx}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/30 px-2.5 py-0.5 text-xs font-medium text-sky-800 dark:text-sky-300"
                            >
                              <span>{domain}</span>
                              {editable && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    setForm((prev) => ({
                                      ...prev,
                                      domains: prev.domains.filter(
                                        (_, i) => i !== idx,
                                      ),
                                    }))
                                  }
                                  className="text-sky-500 hover:text-rose-500 font-bold leading-none cursor-pointer"
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Technical focus */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Trọng tâm kỹ thuật (Technical Focus)
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Đã chọn {form.technical_focus.length}/30
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {TECHNICAL_FOCUS_OPTIONS.map((opt) => {
                          const active = form.technical_focus.includes(
                            opt.value,
                          )
                          if (!editable && !active) return null
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={!editable || busy}
                              onClick={() => toggleTechnicalFocus(opt.value)}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                                active
                                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                              } ${editable ? 'cursor-pointer' : ''}`}
                            >
                              {active ? '✓ ' : ''}
                              {opt.label}
                            </button>
                          )
                        })}
                        {!editable && form.technical_focus.length === 0 && (
                          <p className="text-xs text-slate-400 italic">
                            Chưa thiết lập trọng tâm kỹ thuật.
                          </p>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 03. Học vấn, Ngoại ngữ & Chứng chỉ */}
                  <section>
                    <h3>
                      <span>03</span> Học vấn, ngoại ngữ & chứng chỉ{' '}
                      <small className="font-normal text-[11px] text-slate-400">
                        (Tùy chọn)
                      </small>
                    </h3>

                    {/* Education */}
                    <div className="space-y-3 mb-5 pb-4 border-b border-slate-200/70 dark:border-slate-800">
                      <div className="jd-two-fields items-end">
                        <label>
                          Bằng cấp yêu cầu
                          <select
                            value={form.required_degree}
                            disabled={!editable || busy}
                            onChange={(e) =>
                              updateField(
                                'required_degree',
                                e.target.value as RequiredDegree,
                              )
                            }
                          >
                            {Object.entries(degreeLabels).map(
                              ([val, label]) => (
                                <option key={val} value={val}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                        <label className="!flex !flex-row items-center gap-2 pb-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={form.is_strict_education}
                            disabled={!editable || busy}
                            onChange={(e) =>
                              updateField(
                                'is_strict_education',
                                e.target.checked,
                              )
                            }
                            style={{ width: '16px', height: '16px' }}
                            className="accent-emerald-600 shrink-0"
                          />
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                            Bắt buộc
                          </span>
                        </label>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                          Chuyên ngành ưu tiên
                        </span>
                        {editable && (
                          <TagInputRow
                            value={majorDraft}
                            onChange={setMajorDraft}
                            onAdd={() =>
                              addStringTags(
                                'preferred_majors',
                                majorDraft,
                                20,
                                () => setMajorDraft(''),
                              )
                            }
                            disabled={busy}
                            placeholder="VD: Software Engineering, Computer Science..."
                          />
                        )}
                        {form.preferred_majors.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {form.preferred_majors.map((major, idx) => (
                              <span
                                key={`${major}-${idx}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs text-slate-700 dark:text-slate-200"
                              >
                                <span>{major}</span>
                                {editable && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      setForm((prev) => ({
                                        ...prev,
                                        preferred_majors:
                                          prev.preferred_majors.filter(
                                            (_, i) => i !== idx,
                                          ),
                                      }))
                                    }
                                    className="text-slate-400 hover:text-rose-500 font-bold leading-none cursor-pointer"
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Languages */}
                    <div className="space-y-2.5 mb-5 pb-4 border-b border-slate-200/70 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Yêu cầu ngoại ngữ ({form.languages.length}/10)
                        </span>
                        {editable && (
                          <button
                            type="button"
                            disabled={busy || form.languages.length >= 10}
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                languages: [
                                  ...prev.languages,
                                  {
                                    language: 'English',
                                    requirement_type: 'preferred_reading',
                                    min_level: 'intermediate',
                                  },
                                ],
                              }))
                            }
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-45"
                          >
                            + Thêm ngoại ngữ
                          </button>
                        )}
                      </div>

                      {form.languages.length > 0 ? (
                        <div className="space-y-2">
                          {form.languages.map((lang, idx) => (
                            <div
                              key={idx}
                              className="grid grid-cols-1 sm:grid-cols-[1fr_1.2fr_1fr_auto] gap-2 items-center"
                            >
                              <input
                                type="text"
                                value={lang.language}
                                maxLength={100}
                                disabled={!editable || busy}
                                placeholder="VD: English, Japanese"
                                onChange={(e) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    languages: prev.languages.map((item, i) =>
                                      i === idx
                                        ? { ...item, language: e.target.value }
                                        : item,
                                    ),
                                  }))
                                }
                              />
                              <select
                                value={lang.requirement_type}
                                disabled={!editable || busy}
                                onChange={(e) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    languages: prev.languages.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            requirement_type: e.target
                                              .value as LanguageRequirementType,
                                          }
                                        : item,
                                    ),
                                  }))
                                }
                              >
                                {Object.entries(
                                  languageRequirementTypeLabels,
                                ).map(([val, lbl]) => (
                                  <option key={val} value={val}>
                                    {lbl}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={lang.min_level || ''}
                                disabled={!editable || busy}
                                onChange={(e) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    languages: prev.languages.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            min_level: e.target.value || null,
                                          }
                                        : item,
                                    ),
                                  }))
                                }
                              >
                                <option value="">Trình độ: Không bắt buộc</option>
                                {lang.min_level &&
                                  !(
                                    lang.min_level in languageMinLevelLabels
                                  ) && (
                                    <option value={lang.min_level}>
                                      {lang.min_level}
                                    </option>
                                  )}
                                {Object.entries(languageMinLevelLabels).map(
                                  ([val, lbl]) => (
                                    <option key={val} value={val}>
                                      {lbl}
                                    </option>
                                  ),
                                )}
                              </select>
                              {editable && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  aria-label="Xóa ngoại ngữ"
                                  onClick={() =>
                                    setForm((prev) => ({
                                      ...prev,
                                      languages: prev.languages.filter(
                                        (_, i) => i !== idx,
                                      ),
                                    }))
                                  }
                                  className="rounded-lg border border-rose-200 dark:border-rose-900/60 px-2.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 italic">
                          Không có yêu cầu ngoại ngữ.
                        </p>
                      )}
                    </div>

                    {/* Certifications */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                          Chứng chỉ bắt buộc ({form.cert_required.length}/20)
                        </span>
                        {editable && (
                          <TagInputRow
                            value={certReqDraft}
                            onChange={setCertReqDraft}
                            onAdd={() =>
                              addStringTags(
                                'cert_required',
                                certReqDraft,
                                20,
                                () => setCertReqDraft(''),
                              )
                            }
                            disabled={busy}
                            placeholder="VD: AWS Certified..."
                          />
                        )}
                        {form.cert_required.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {form.cert_required.map((c, idx) => (
                              <span
                                key={`${c}-${idx}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 text-xs text-amber-800 dark:text-amber-300"
                              >
                                <span>{c}</span>
                                {editable && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      setForm((prev) => ({
                                        ...prev,
                                        cert_required:
                                          prev.cert_required.filter(
                                            (_, i) => i !== idx,
                                          ),
                                      }))
                                    }
                                    className="text-amber-600 hover:text-rose-500 font-bold cursor-pointer"
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                          Chứng chỉ ưu tiên ({form.cert_preferred.length}/20)
                        </span>
                        {editable && (
                          <TagInputRow
                            value={certPrefDraft}
                            onChange={setCertPrefDraft}
                            onAdd={() =>
                              addStringTags(
                                'cert_preferred',
                                certPrefDraft,
                                20,
                                () => setCertPrefDraft(''),
                              )
                            }
                            disabled={busy}
                            placeholder="VD: CKA, PMP..."
                          />
                        )}
                        {form.cert_preferred.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {form.cert_preferred.map((c, idx) => (
                              <span
                                key={`${c}-${idx}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-700 dark:text-slate-200"
                              >
                                <span>{c}</span>
                                {editable && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      setForm((prev) => ({
                                        ...prev,
                                        cert_preferred:
                                          prev.cert_preferred.filter(
                                            (_, i) => i !== idx,
                                          ),
                                      }))
                                    }
                                    className="text-slate-400 hover:text-rose-500 font-bold cursor-pointer"
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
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
