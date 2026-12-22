// Type FormState, hàm buildBaseline, tách tag và component nhập tag cho form JD HM.
import { type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type {
  EmploymentType,
  JD,
  LanguageRequirementDTO,
  MustHaveSkillDTO,
  NiceToHaveSkillDTO,
  RequiredDegree,
  SkillOrGroupDTO,
  WorkMode,
} from '@/domain/models/JD'
import { monthsToYearsInput } from '@/shared/experience'
import {
  scoringWeightsToPercent,
  type ScoringWeightsPercent,
} from '../../constants'

export type ModalTab = 'basic' | 'expertise' | 'document'

export type FormState = {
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
  skill_or_groups: SkillOrGroupDTO[]
  domains: string[]
  technical_focus: string[]
  required_degree: RequiredDegree
  preferred_majors: string[]
  is_strict_education: boolean
  languages: LanguageRequirementDTO[]
  cert_required: string[]
  cert_preferred: string[]
  scoring_weights: ScoringWeightsPercent
}

export function buildBaseline(initial?: JD): FormState {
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
    skill_or_groups: initial?.skills_config?.skill_or_groups
      ? initial.skills_config.skill_or_groups.map((g) => ({
          group_name: g.group_name,
          min_match: g.min_match,
          options: g.options.map((branch) => [...branch]),
        }))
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
    scoring_weights: scoringWeightsToPercent(initial?.scoring_weights),
  }
}

export function splitTokens(raw: string): string[] {
  return raw
    .split(/[,\r\n]+/)
    .map((item) => item.trim().replace(/^[\u2022*-]\s+/, '').trim())
    .filter(Boolean)
}

export function TagInputRow({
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
