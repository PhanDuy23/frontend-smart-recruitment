// Tab xem trước bản JD hoàn chỉnh trong modal của Hiring Manager.
import type { EmploymentType, JD, WorkMode } from '@/domain/models/JD'
import JdDocument from '../JdDocument'
import { jdLabels, scoringWeightsFromPercent } from '../../constants'
import type { FormState } from './HmJdFormHelpers'

export interface HmJdDocumentTabProps {
  initial?: JD
  form: FormState
  previewMinMonths: number | null
  previewMaxMonths: number | null
}

export function HmJdDocumentTab({
  initial,
  form,
  previewMinMonths,
  previewMaxMonths,
}: HmJdDocumentTabProps) {
  return (
    <JdDocument
      jd={
        initial
          ? {
              ...initial,
              employment_type: (form.employment_type || null) as EmploymentType | null,
              work_mode: (form.work_mode || null) as WorkMode | null,
              work_location: form.work_location.trim() || null,
              workplace: {
                employment_type: (form.employment_type || null) as EmploymentType | null,
                work_mode: (form.work_mode || null) as WorkMode | null,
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
        skill_or_groups: form.skill_or_groups,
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
        employment_type: (form.employment_type || null) as EmploymentType | null,
        work_mode: (form.work_mode || null) as WorkMode | null,
        work_location: form.work_location.trim() || null,
        scoring_weights: scoringWeightsFromPercent(form.scoring_weights),
      }}
      status={initial ? jdLabels[initial.status] : 'Bản nháp'}
    />
  )
}
