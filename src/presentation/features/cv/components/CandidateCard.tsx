export interface CandidateCardData {
  id: string
  code?: string
  fullName: string
  roleTitle: string
  skills: string[]
  level?: string | null
  status?: string | null
  summary?: string | null
  yearsOfExperience?: number | null
  updatedAt?: string | number | null
  processingStatus?: string | null
  currentWork?: string | null
  email?: string | null
}

const PROCESSING_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Chờ xử lý', cls: 'text-sky-700 bg-sky-50' },
  processing: { label: 'Đang xử lý', cls: 'text-violet-700 bg-violet-50' },
  failed: { label: 'Xử lý lỗi', cls: 'text-rose-700 bg-rose-50' },
}

interface CandidateCardProps {
  candidate: CandidateCardData
  onClick?: (id: string) => void
}

const getStatusBadge = (status?: string | null) => {
  if (!status) return null

  const s = status.toLowerCase()
  switch (s) {
    case 'active':
      return {
        label: 'Hoạt động',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
        dotClass: 'bg-emerald-500',
      }
    case 'draft':
      return {
        label: 'Bản nháp',
        badgeClass: 'bg-stone-100 text-stone-600 border-stone-200',
        dotClass: 'bg-stone-400',
      }
    case 'archived':
      return {
        label: 'Lưu trữ',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/60',
        dotClass: 'bg-amber-500',
      }
    case 'rejected':
      return {
        label: 'Từ chối',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/60',
        dotClass: 'bg-rose-500',
      }
    case 'hired':
      return {
        label: 'Đã tuyển dụng',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200/60',
        dotClass: 'bg-sky-500',
      }
    default:
      return {
        label: status,
        badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
        dotClass: 'bg-stone-400',
      }
  }
}

export default function CandidateCard({
  candidate,
  onClick,
}: CandidateCardProps) {
  const statusBadge = getStatusBadge(candidate.status)

  return (
    <div
      onClick={() => onClick?.(candidate.id)}
      className="group relative flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-5 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_8px_20px_-4px_rgba(0,0,0,0.08)] cursor-pointer select-none"
    >
      <div className="space-y-3">
        {/* Top Header: Candidate Name & Status Badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-stone-900 tracking-tight truncate transition-colors group-hover:text-amber-900">
              {candidate.fullName}
            </h3>
            {/* Role Title */}
            <p className="mt-0.5 text-xs font-medium text-stone-500 truncate">
              {candidate.roleTitle}
            </p>
            {candidate.currentWork && (
              <p className="mt-0.5 text-[11px] text-stone-400 truncate">
                {candidate.currentWork}
              </p>
            )}
          </div>

          {/* Status Badge */}
          {statusBadge && (
            <span
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.badgeClass}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${statusBadge.dotClass}`}
              />
              {statusBadge.label}
            </span>
          )}
        </div>

        {/* Experience & Level Row */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {candidate.yearsOfExperience !== undefined &&
            candidate.yearsOfExperience !== null && (
              <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                <svg
                  className="h-3 w-3 text-stone-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
                {candidate.yearsOfExperience} năm KN
              </span>
            )}

          {candidate.level ? (
            <span className="inline-flex items-center rounded-md bg-indigo-50 border border-indigo-100/80 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
              {candidate.level}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-md bg-stone-50 border border-stone-200/60 px-2 py-0.5 text-[11px] font-medium text-stone-400">
              Chưa phân cấp
            </span>
          )}

          {candidate.processingStatus &&
            PROCESSING_BADGE[candidate.processingStatus] && (
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${PROCESSING_BADGE[candidate.processingStatus].cls}`}
              >
                {PROCESSING_BADGE[candidate.processingStatus].label}
              </span>
            )}
        </div>

        {/* Skill Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {candidate.skills && candidate.skills.length > 0 ? (
            candidate.skills.slice(0, 4).map((skill, index) => (
              <span
                key={`${skill}-${index}`}
                className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600 transition-colors group-hover:bg-stone-200/70"
              >
                {skill}
              </span>
            ))
          ) : (
            <span className="text-xs italic text-stone-400">
              Chưa có kỹ năng
            </span>
          )}
          {candidate.skills && candidate.skills.length > 4 && (
            <span className="inline-flex items-center rounded-full bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-400">
              +{candidate.skills.length - 4}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
