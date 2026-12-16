import type { Candidate, CVDetail, SkillDetail } from '@/domain/models/CV'
import { normalizeNullableText } from '@/shared/helpers'
import {
  GENDER_LABELS,
  PROFICIENCY_LABELS,
  formatDate,
  formatDateTime,
  formatMonthsDuration,
  formatYears,
  labelOf,
} from '../../cvHelpers'
import {
  Card,
  CardTitle,
  EditIconButton,
  EnrichmentTagsRow,
  InfoRow,
  SkillPill,
} from './CvDetailPrimitives'

export interface CvOverviewTabProps {
  cv: CVDetail
  candidate: Candidate
  technicalSkills: SkillDetail[]
  softSkills: SkillDetail[]
  languages: NonNullable<CVDetail['languages']>
  cvLevelLabel: string | null
  isReadOnly: boolean
  allowEditEvaluation: boolean
  isEditingNote: boolean
  noteText: string
  isSavingNote: boolean
  onSetIsEditingNote: (editing: boolean) => void
  onChangeNoteText: (value: string) => void
  onSaveNote: () => void
  onDeleteNote: () => void
  onOpenEditCv: (defaultTab: 'general' | 'skills' | 'languages') => void
  onOpenEditCandidate: () => void
}

export function CvOverviewTab({
  cv,
  candidate,
  technicalSkills,
  softSkills,
  languages,
  cvLevelLabel,
  isReadOnly,
  allowEditEvaluation,
  isEditingNote,
  noteText,
  isSavingNote,
  onSetIsEditingNote,
  onChangeNoteText,
  onSaveNote,
  onDeleteNote,
  onOpenEditCv,
  onOpenEditCandidate,
}: CvOverviewTabProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <div className="flex items-center justify-between mb-2">
            <CardTitle>Tóm tắt hồ sơ</CardTitle>
            {!isReadOnly && (
              <EditIconButton
                onClick={() => onOpenEditCv('general')}
                title="Chỉnh sửa tóm tắt hồ sơ"
              />
            )}
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {cv.summary || 'Chưa có tóm tắt.'}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <CardTitle>
              Kỹ năng chuyên môn ({technicalSkills.length})
            </CardTitle>
            {!isReadOnly && (
              <EditIconButton
                onClick={() => onOpenEditCv('skills')}
                title="Chỉnh sửa kỹ năng chuyên môn"
              />
            )}
          </div>
          {technicalSkills.length ? (
            <div className="flex flex-wrap gap-2">
              {technicalSkills.map((s) => (
                <SkillPill key={s.cv_skill_id} skill={s} />
              ))}
            </div>
          ) : (
            <p className="text-xs italic text-slate-400 dark:text-slate-500">
              Chưa có kỹ năng chuyên môn.
            </p>
          )}
        </Card>

        {cv.proven_skills && cv.proven_skills.length > 0 && (
          <Card>
            <div className="flex items-center justify-between mb-3">
              <CardTitle dot="bg-teal-500">
                Kỹ năng có bằng chứng thực tế ({cv.proven_skills.length})
              </CardTitle>
            </div>
            <div className="flex flex-wrap gap-2">
              {cv.proven_skills.map((ps) => {
                const dur = formatMonthsDuration(ps.total_months_used)
                const counts = [
                  ps.work_exp_count > 0 ? `${ps.work_exp_count} công ty` : null,
                  ps.project_count > 0 ? `${ps.project_count} dự án` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <span
                    key={ps.canonical}
                    title={counts ? `Xuất hiện trong ${counts}` : undefined}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200/80 dark:border-teal-800/60 bg-teal-50/50 dark:bg-teal-950/25 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-200"
                  >
                    <span>{ps.canonical}</span>
                    {dur && (
                      <span className="rounded-full bg-teal-600 dark:bg-teal-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                        {dur}
                      </span>
                    )}
                    {counts && (
                      <span className="text-[10px] font-medium text-teal-700/80 dark:text-teal-300/80">
                        ({counts})
                      </span>
                    )}
                  </span>
                )
              })}
            </div>
          </Card>
        )}

        <Card>
          <div className="flex items-center justify-between mb-3">
            <CardTitle dot="bg-amber-500">
              Kỹ năng mềm ({softSkills.length})
            </CardTitle>
            {!isReadOnly && (
              <EditIconButton
                onClick={() => onOpenEditCv('skills')}
                title="Chỉnh sửa kỹ năng mềm"
              />
            )}
          </div>
          {softSkills.length ? (
            <div className="flex flex-wrap gap-2">
              {softSkills.map((s) => (
                <SkillPill key={s.cv_skill_id} skill={s} />
              ))}
            </div>
          ) : (
            <p className="text-xs italic text-slate-400 dark:text-slate-500">
              Chưa có kỹ năng mềm.
            </p>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <CardTitle dot="bg-sky-500">
              Ngoại ngữ ({languages.length})
            </CardTitle>
            {!isReadOnly && (
              <EditIconButton
                onClick={() => onOpenEditCv('languages')}
                title="Chỉnh sửa ngoại ngữ"
              />
            )}
          </div>
          {languages.length ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {languages.map((l) => (
                <div
                  key={l.cv_language_id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-[#222E42] bg-slate-50/70 dark:bg-[#101725] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {l.name}
                      {l.code && (
                        <span className="ml-1.5 font-mono text-[10px] uppercase text-slate-400 dark:text-slate-500">
                          {l.code}
                        </span>
                      )}
                    </p>
                    {l.certificate && (
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {l.certificate}
                      </p>
                    )}
                  </div>
                  {l.proficiency && (
                    <span className="shrink-0 rounded-md bg-white dark:bg-[#1C2638] border border-transparent dark:border-[#2E3C54] px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-200 shadow-xs">
                      {labelOf(PROFICIENCY_LABELS, l.proficiency)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs italic text-slate-400 dark:text-slate-500">
              Chưa ghi nhận ngoại ngữ.
            </p>
          )}
        </Card>
      </div>

      <div className="space-y-6">
        {/* CV v2 Red Flags Alert Card (only shown when any risk signal exists) */}
        {cv.red_flags &&
          (cv.red_flags.job_hopping_detected ||
            cv.red_flags.employment_gaps_months > 0 ||
            cv.red_flags.keyword_stuffing_ratio >= 0.4) && (
            <Card className="border-amber-200/80 bg-amber-50/45 dark:border-amber-900/50 dark:bg-amber-950/20">
              <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Lưu ý &amp; Tín hiệu rủi ro
              </h4>
              <ul className="space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
                {cv.red_flags.job_hopping_detected && (
                  <li className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    <span>Phát hiện dấu hiệu nhảy việc thường xuyên</span>
                  </li>
                )}
                {cv.red_flags.employment_gaps_months > 0 && (
                  <li className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>
                      Khoảng trống việc làm:{' '}
                      <strong>
                        {formatMonthsDuration(
                          cv.red_flags.employment_gaps_months,
                        )}
                      </strong>
                    </span>
                  </li>
                )}
                {cv.red_flags.keyword_stuffing_ratio >= 0.4 && (
                  <li className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>
                      Tỷ lệ kỹ năng chưa có bằng chứng thực tế:{' '}
                      <strong>
                        {Math.round(cv.red_flags.keyword_stuffing_ratio * 100)}%
                      </strong>
                    </span>
                  </li>
                )}
              </ul>
            </Card>
          )}

        {/* CV v2 Experience Stats Card */}
        {cv.experience_stats && (
          <Card>
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Phân tích thâm niên
            </h4>
            <div className="divide-y divide-slate-100 dark:divide-[#222E42]">
              <InfoRow
                label="Kinh nghiệm chính thức"
                value={
                  formatMonthsDuration(
                    cv.experience_stats.total_formal_exp_months,
                  ) || '0 tháng'
                }
              />
              <InfoRow
                label="Thời gian thực tập"
                value={
                  formatMonthsDuration(
                    cv.experience_stats.total_internship_months,
                  ) || '0 tháng'
                }
              />
              <InfoRow
                label="Thâm niên trung bình"
                value={
                  formatMonthsDuration(cv.experience_stats.avg_tenure_months) ||
                  'Chưa có'
                }
              />
            </div>
            {(cv.experience_stats.domains?.length > 0 ||
              cv.experience_stats.technical_focus?.length > 0) && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[#222E42]">
                <EnrichmentTagsRow
                  domains={cv.experience_stats.domains}
                  technicalFocus={cv.experience_stats.technical_focus}
                />
              </div>
            )}
          </Card>
        )}

        {/* Evaluation Card */}
        <Card>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Đánh giá phỏng vấn
            </h4>
            {!isEditingNote && allowEditEvaluation && (
              <EditIconButton
                onClick={() => onSetIsEditingNote(true)}
                title="Chỉnh sửa đánh giá"
              />
            )}
          </div>

          {isEditingNote ? (
            <div className="space-y-2 mt-2">
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => onChangeNoteText(e.target.value)}
                placeholder="Nhập đánh giá phỏng vấn..."
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] p-2.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition leading-relaxed"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                {cv.note ? (
                  <button
                    type="button"
                    onClick={onDeleteNote}
                    disabled={isSavingNote}
                    className="text-[11px] text-rose-600 hover:text-rose-700 dark:text-rose-400 font-medium cursor-pointer"
                  >
                    Xóa đánh giá
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeNoteText(cv.note || '')
                      onSetIsEditingNote(false)
                    }}
                    disabled={isSavingNote}
                    className="px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={onSaveNote}
                    disabled={isSavingNote}
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
                  >
                    {isSavingNote ? 'Đang lưu...' : 'Lưu'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line mt-1">
              {cv.note || (
                <span className="italic text-slate-400 dark:text-slate-500">
                  Chưa có đánh giá.
                </span>
              )}
            </p>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Thông tin hồ sơ
            </h4>
            {!isReadOnly && (
              <EditIconButton
                onClick={() => onOpenEditCv('general')}
                title="Chỉnh sửa thông tin hồ sơ"
              />
            )}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-[#222E42]">
            <InfoRow
              label="Tổng kinh nghiệm"
              value={formatYears(
                cv.total_months_of_experience != null
                  ? cv.total_months_of_experience / 12
                  : cv.total_years_of_experience,
              )}
            />
            <InfoRow label="Cấp bậc" value={cvLevelLabel} />
            <InfoRow label="Ngày tạo" value={formatDateTime(cv.created_at)} />
            <InfoRow label="Cập nhật" value={formatDateTime(cv.updated_at)} />
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Thông tin ứng viên
            </h4>
            {!isReadOnly && (
              <EditIconButton
                onClick={onOpenEditCandidate}
                title="Chỉnh sửa thông tin ứng viên"
              />
            )}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-[#222E42]">
            <InfoRow label="Họ tên" value={candidate.full_name} />
            <InfoRow
              label="Giới tính"
              value={labelOf(GENDER_LABELS, candidate.gender)}
            />
            <InfoRow
              label="Ngày sinh"
              value={formatDate(candidate.date_of_birth)}
            />
            <InfoRow label="Email" value={candidate.email} />
            <InfoRow label="Điện thoại" value={candidate.phone_number} />
            <InfoRow
              label="Địa chỉ"
              value={normalizeNullableText(candidate.address) || 'Không có địa chỉ'}
            />
          </div>
        </Card>

        {cv.cv_level?.description && (
          <Card>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              Mô tả cấp bậc · {cv.cv_level.name}
            </h4>
            <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {cv.cv_level.description}
            </p>
          </Card>
        )}
      </div>
    </div>
  )
}
