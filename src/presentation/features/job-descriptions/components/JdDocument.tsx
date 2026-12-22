// Component render bản mô tả công việc (JD) theo bố cục tài liệu chuẩn.
import type {
  CertificationsRequirementDTO,
  EducationRequirementDTO,
  EmploymentType,
  JD,
  LanguageRequirementDTO,
  MustHaveSkillDTO,
  NiceToHaveSkillDTO,
  ScoringWeightsDTO,
  SkillOrGroupDTO,
  WorkMode,
} from '@/domain/models/JD'
import { formatOrBranchSkills } from '../skillOrGroupHelpers'
import {
  degreeLabels,
  employmentTypeLabels,
  formatExperienceRange,
  languageMinLevelLabels,
  languageRequirementTypeLabels,
  proficiencyLabels,
  technicalFocusLabels,
  workModeLabels,
} from '../constants'
import { normalizeNullableText } from '@/shared/helpers'

export const JD_LEVELS = [
  'Intern',
  'Fresher',
  'Junior',
  'Middle',
  'Senior',
  'Lead',
  'Manager',
  'Director',
] as const

export const jobValue = (
  value: string | null | undefined,
  kind?: 'employment' | 'mode',
) =>
  value
    ? (kind === 'employment'
        ? employmentTypeLabels[value as EmploymentType]
        : kind === 'mode'
          ? workModeLabels[value as WorkMode]
          : value) || value
    : 'Chưa bổ sung'

function Paragraphs({ value }: { value: string }) {
  const lines = value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (!lines.length)
    return <p className="jd-doc-placeholder">Chưa bổ sung nội dung</p>
  return (
    <div className="jd-doc-lines">
      {lines.map((line, i) =>
        /^[•*-]\s+/.test(line) ? (
          <p className="jd-doc-bullet" key={i}>
            {line.replace(/^[•*-]\s+/, '')}
          </p>
        ) : (
          <p key={i}>{line}</p>
        ),
      )}
    </div>
  )
}

export interface JdDocumentDraft {
  role: string
  level: string
  description: string
  min_experience_months?: number | null
  max_experience_months?: number | null
  must_have_skills?: MustHaveSkillDTO[]
  nice_to_have_skills?: NiceToHaveSkillDTO[]
  skill_or_groups?: SkillOrGroupDTO[]
  skills?: string[]
  domains?: string[]
  technical_focus?: string[]
  education?: EducationRequirementDTO
  languages?: LanguageRequirementDTO[]
  certifications?: CertificationsRequirementDTO
  employment_type?: EmploymentType | null
  work_mode?: WorkMode | null
  work_location?: string | null
  scoring_weights?: ScoringWeightsDTO
}

export default function JdDocument({
  jd,
  draft,
  status,
}: {
  jd?: JD
  draft: JdDocumentDraft
  status: string
}) {
  const empType =
    draft.employment_type ??
    jd?.workplace?.employment_type ??
    jd?.employment_type
  const workMode =
    draft.work_mode ?? jd?.workplace?.work_mode ?? jd?.work_mode
  const workLocation = normalizeNullableText(
    draft.work_location ?? jd?.workplace?.work_location ?? jd?.work_location,
  )

  const minExp =
    draft.min_experience_months !== undefined
      ? draft.min_experience_months
      : (jd?.experience_range?.min_experience_months ??
        jd?.min_experience_months ??
        null)
  const maxExp =
    draft.max_experience_months !== undefined
      ? draft.max_experience_months
      : (jd?.experience_range?.max_experience_months ??
        jd?.max_experience_months ??
        null)

  const mustHave =
    draft.must_have_skills ?? jd?.skills_config?.must_have_skills ?? []
  const niceToHave =
    draft.nice_to_have_skills ?? jd?.skills_config?.nice_to_have_skills ?? []
  const skillOrGroups =
    draft.skill_or_groups ?? jd?.skills_config?.skill_or_groups ?? []
  const domains = draft.domains ?? jd?.domains ?? []
  const technicalFocus = draft.technical_focus ?? jd?.technical_focus ?? []
  const education = draft.education ?? jd?.education
  const languages = draft.languages ?? jd?.languages ?? []
  const certifications = draft.certifications ?? jd?.certifications

  const hasQualifications = Boolean(
    (education &&
      (education.required_degree !== 'none' ||
        education.preferred_majors.length > 0)) ||
      languages.length > 0 ||
      (certifications &&
        (certifications.required.length > 0 ||
          certifications.preferred.length > 0)),
  )

  const contactEmail =
    jd?.contact_info?.contact_email ?? jd?.contact_email ?? null
  const contactPhone =
    jd?.contact_info?.contact_phone ?? jd?.contact_phone ?? null
  const applicationInstructions =
    jd?.contact_info?.application_instructions ??
    jd?.application_instructions ??
    null

  let sectionIdx = 2

  return (
    <div className="jd-document-wrap">
      <article className="jd-document">
        <header>
          <span>MÔ TẢ CÔNG VIỆC</span>
          <h1>{draft.role.trim() || 'Tên vị trí tuyển dụng'}</h1>
          <p>
            {draft.level || 'Chưa chọn cấp bậc'} <span>·</span> {status}
          </p>
        </header>

        <dl className="jd-doc-facts">
          <div>
            <dt>Cấp bậc</dt>
            <dd>{draft.level || 'Chưa chọn'}</dd>
          </div>
          <div>
            <dt>Kinh nghiệm</dt>
            <dd>{formatExperienceRange(minExp, maxExp, 'Chưa xác định')}</dd>
          </div>
          <div>
            <dt>Loại hình công việc</dt>
            <dd>{jobValue(empType, 'employment')}</dd>
          </div>
          <div>
            <dt>Hình thức làm việc</dt>
            <dd>{jobValue(workMode, 'mode')}</dd>
          </div>
          <div className="jd-doc-full">
            <dt>Địa điểm</dt>
            <dd>
              {workLocation || 'Không có địa chỉ'}
            </dd>
          </div>
          {domains.length > 0 && (
            <div className="jd-doc-full">
              <dt>Lĩnh vực</dt>
              <dd>{domains.join(', ')}</dd>
            </div>
          )}
        </dl>

        <section>
          <h2>1. Nhiệm vụ & trách nhiệm</h2>
          <Paragraphs value={draft.description} />
        </section>

        <section>
          <h2>2. Kỹ năng chuyên môn</h2>
          {mustHave.length > 0 ? (
            <div className="space-y-2">
              <p className="font-semibold text-xs uppercase tracking-wide opacity-75">
                Kỹ năng bắt buộc
              </p>
              <ul>
                {mustHave.map((skill, idx) => (
                  <li key={`${skill.canonical}-${idx}`}>
                    <strong>{skill.name}</strong>
                    {skill.min_proficiency
                      ? ` — ${proficiencyLabels[skill.min_proficiency]}`
                      : ''}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="jd-doc-placeholder">Chưa bổ sung kỹ năng bắt buộc</p>
          )}

          {skillOrGroups.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="font-semibold text-xs uppercase tracking-wide opacity-75">
                Nhóm kỹ năng thay thế
              </p>
              <ul>
                {skillOrGroups.map((group, idx) => (
                  <li key={`${group.group_name}-${idx}`}>
                    <strong>{group.group_name}:</strong>{' '}
                    {group.options
                      .map(formatOrBranchSkills)
                      .filter(Boolean)
                      .join(' — hoặc — ')}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {niceToHave.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="font-semibold text-xs uppercase tracking-wide opacity-75">
                Kỹ năng ưu tiên / Lợi thế
              </p>
              <ul>
                {niceToHave.map((skill, idx) => (
                  <li key={`${skill.canonical}-${idx}`}>{skill.name}</li>
                ))}
              </ul>
            </div>
          )}

          {technicalFocus.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="font-semibold text-xs uppercase tracking-wide opacity-75">
                Trọng tâm kỹ thuật
              </p>
              <p>
                {technicalFocus
                  .map((tf) => technicalFocusLabels[tf] || tf)
                  .join(' · ')}
              </p>
            </div>
          )}
        </section>

        {hasQualifications && (
          <section>
            <h2>{++sectionIdx}. Học vấn, ngoại ngữ & chứng chỉ</h2>
            <div className="space-y-2">
              {education &&
                (education.required_degree !== 'none' ||
                  education.preferred_majors.length > 0) && (
                  <p>
                    <strong>Học vấn:</strong>{' '}
                    {degreeLabels[education.required_degree]}
                    {education.is_strict ? ' (Bắt buộc)' : ''}
                    {education.preferred_majors.length > 0
                      ? ` · Chuyên ngành: ${education.preferred_majors.join(', ')}`
                      : ''}
                  </p>
                )}
              {languages.length > 0 && (
                <div>
                  <strong>Ngoại ngữ:</strong>
                  <ul>
                    {languages.map((lang, idx) => (
                      <li key={idx}>
                        {lang.language} —{' '}
                        {languageRequirementTypeLabels[lang.requirement_type] ||
                          lang.requirement_type}
                        {lang.min_level
                          ? ` (${languageMinLevelLabels[lang.min_level as keyof typeof languageMinLevelLabels] || lang.min_level})`
                          : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {certifications && certifications.required.length > 0 && (
                <p>
                  <strong>Chứng chỉ bắt buộc:</strong>{' '}
                  {certifications.required.join(', ')}
                </p>
              )}
              {certifications && certifications.preferred.length > 0 && (
                <p>
                  <strong>Chứng chỉ ưu tiên:</strong>{' '}
                  {certifications.preferred.join(', ')}
                </p>
              )}
            </div>
          </section>
        )}

        <section>
          <h2>{++sectionIdx}. Quyền lợi & đãi ngộ</h2>
          {jd?.benefits ? (
            <Paragraphs value={jd.benefits} />
          ) : (
            <p className="jd-doc-placeholder">Chờ HR Manager bổ sung</p>
          )}
        </section>

        <section>
          <h2>{++sectionIdx}. Liên hệ & cách ứng tuyển</h2>
          <p>
            Email: {contactEmail || 'Chờ HR Manager bổ sung'}
          </p>
          {contactPhone && <p>Điện thoại: {contactPhone}</p>}
          {applicationInstructions ? (
            <Paragraphs value={applicationInstructions} />
          ) : (
            <p className="jd-doc-placeholder">
              Chờ HR Manager bổ sung hướng dẫn ứng tuyển
            </p>
          )}
        </section>
      </article>
    </div>
  )
}
