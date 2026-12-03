import type { HmJd } from '@/domain/models/HmJd'
import { formatExperienceYears, roundToHalfYear } from '@/shared/experience'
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
const employment: Record<string, string> = {
  FULL_TIME: 'Toàn thời gian',
  PART_TIME: 'Bán thời gian',
  INTERNSHIP: 'Thực tập',
  CONTRACT: 'Hợp đồng',
  FREELANCE: 'Cộng tác tự do',
}
const workModes: Record<string, string> = {
  ONSITE: 'Tại văn phòng',
  HYBRID: 'Kết hợp',
  REMOTE: 'Từ xa',
}
export const jobValue = (
  value: string | null | undefined,
  kind?: 'employment' | 'mode',
) =>
  value
    ? (kind === 'employment'
        ? employment[value]
        : kind === 'mode'
          ? workModes[value]
          : value) || value
    : 'Chờ HR Manager bổ sung'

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
export default function JdDocument({
  jd,
  draft,
  status,
}: {
  jd?: HmJd
  draft: {
    role: string
    level: string
    skills: string[]
    description: string
    required_experience: string
    months?: string
    years?: string
  }
  status: string
}) {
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
            <dt>Kinh nghiệm tối thiểu</dt>
            <dd>
              {draft.years !== undefined
                ? draft.years === ''
                  ? 'Chưa xác định'
                  : Number(draft.years) === 0
                    ? 'Không yêu cầu kinh nghiệm'
                    : `${roundToHalfYear(Number(draft.years))} năm`
                : draft.months === '' || draft.months === undefined
                  ? 'Chưa xác định'
                  : formatExperienceYears(Number(draft.months), 'Chưa xác định')}
            </dd>
          </div>
          <div>
            <dt>Loại hình công việc</dt>
            <dd>{jobValue(jd?.employment_type, 'employment')}</dd>
          </div>
          <div>
            <dt>Hình thức làm việc</dt>
            <dd>{jobValue(jd?.work_mode, 'mode')}</dd>
          </div>
          <div className="jd-doc-full">
            <dt>Địa điểm</dt>
            <dd>{jobValue(jd?.work_location)}</dd>
          </div>
        </dl>
        <section>
          <h2>1. Nhiệm vụ & trách nhiệm</h2>
          <Paragraphs value={draft.description} />
        </section>
        <section>
          <h2>2. Kỹ năng cần có</h2>
          {(draft.skills || []).length ? (
            <ul>
              {(draft.skills || []).map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          ) : (
            <p className="jd-doc-placeholder">Chưa bổ sung kỹ năng</p>
          )}
        </section>
        {draft.required_experience?.trim() && (
          <section>
            <h2>3. Yêu cầu kinh nghiệm</h2>
            <Paragraphs value={draft.required_experience} />
          </section>
        )}
        <section>
          <h2>{draft.required_experience?.trim() ? '4' : '3'}. Quyền lợi & đãi ngộ</h2>
          {jd?.benefits ? (
            <Paragraphs value={jd.benefits} />
          ) : (
            <p className="jd-doc-placeholder">Chờ HR Manager bổ sung</p>
          )}
        </section>
        <section>
          <h2>{draft.required_experience?.trim() ? '5' : '4'}. Liên hệ & cách ứng tuyển</h2>
          <p>Email: {jobValue(jd?.contact_email)}</p>
          {jd?.contact_phone && <p>Điện thoại: {jd.contact_phone}</p>}
          {jd?.application_instructions ? (
            <Paragraphs value={jd.application_instructions} />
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
