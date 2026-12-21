// Thẻ tóm tắt thông tin chuyên môn từ Hiring Manager trong modal của HR Manager.
import type { JD, MustHaveSkillDTO, NiceToHaveSkillDTO } from '@/domain/models/JD'
import { SkillOrGroupsPanel } from '../hm-jd/SkillOrGroupsPanel'
import {
  SCORING_WEIGHT_FIELDS,
  degreeLabels,
  formatExperienceRange,
  getJdLevelBadgeClass,
  languageMinLevelLabels,
  languageRequirementTypeLabels,
  proficiencyLabels,
  technicalFocusLabels,
} from '../../constants'

export interface HrManagerJdSummaryCardProps {
  jd: JD
  minExp: number | null
  maxExp: number | null
  mustHaveSkills: MustHaveSkillDTO[]
  niceToHaveSkills: NiceToHaveSkillDTO[]
}

export function HrManagerJdSummaryCard({
  jd,
  minExp,
  maxExp,
  mustHaveSkills,
  niceToHaveSkills,
}: HrManagerJdSummaryCardProps) {
  return (
    <aside className="jd-editor-aside hrm-editor-aside">
      <div className="hrm-hm-card">
        <div className="hrm-hm-card-header">
          <div>
            <p className="ws-eyebrow">THÔNG TIN TỪ HIRING MANAGER</p>
            <h3 className="hrm-hm-title">{jd.role}</h3>
          </div>
          <div className="hrm-hm-badges">
            {jd.level && (
              <span
                className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${getJdLevelBadgeClass(jd.level)}`}
              >
                {jd.level}
              </span>
            )}
            <span className="hrm-badge exp">
              {formatExperienceRange(minExp, maxExp, 'Kinh nghiệm theo JD')}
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
              <span className="hrm-empty-hint">Chưa có kỹ năng bắt buộc</span>
            )}
          </div>
        </div>

        {jd.skills_config?.skill_or_groups &&
          jd.skills_config.skill_or_groups.length > 0 && (
            <div className="hrm-hm-section">
              <SkillOrGroupsPanel
                groups={jd.skills_config.skill_or_groups}
                variant="compact"
              />
            </div>
          )}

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
        {(jd.domains.length > 0 || jd.technical_focus.length > 0) && (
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
                  <p key={i} className="text-slate-600 dark:text-slate-400 pl-2">
                    • {l.language} (
                    {languageRequirementTypeLabels[l.requirement_type] ||
                      l.requirement_type}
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
                  {Math.round((jd.scoring_weights?.[key] ?? 0) * 100)}%
                </strong>
              </span>
            ))}
          </div>
        </div>

        <div className="hrm-hm-section">
          <h4>Mô tả công việc & trách nhiệm</h4>
          <div className="hrm-hm-description">
            {jd.description ? (
              <p className="hrm-hm-text jd-preserve-lines">{jd.description}</p>
            ) : (
              <p className="hrm-empty-hint">Chưa có mô tả chi tiết</p>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
}
