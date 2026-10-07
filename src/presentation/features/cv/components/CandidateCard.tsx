export interface Candidate {
  id: string
  code: string
  fullName: string
  isNew?: boolean
  level?: string
  roleTitle: string
  moreRolesCount?: number
  university: string
  yearsOfExperience: number
  skills: string[]
  moreSkillsCount?: number
  recentCompanies: string[]
  summary: string
  aiScore: number
  updatedAt: string
}

interface CandidateCardProps {
  candidate: Candidate
  onToggleStar?: (id: string) => void
  onDownload?: (id: string) => void
  onShare?: (id: string) => void
  onDelete?: (id: string) => void
  onViewDetails?: (id: string) => void
}

export default function CandidateCard({
  candidate,
  onToggleStar,
  onDownload,
  onShare,
  onDelete,
  onViewDetails,
}: CandidateCardProps) {
  return (
    <div className="group relative rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-200 hover:border-blue-300 hover:shadow-md">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
        {/* Left main info */}
        <div className="flex-1 space-y-3.5">
          {/* Header Line */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
              {candidate.code}
            </span>
            <h3 className="text-lg font-extrabold uppercase tracking-tight text-slate-900">
              {candidate.fullName}
            </h3>
            {candidate.isNew && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-600 border border-amber-200/60">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
                New
              </span>
            )}

            <div className="ml-auto flex items-center gap-2 lg:ml-2">
              {candidate.level && (
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                  {candidate.level}
                </span>
              )}
              <span className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white shadow-sm shadow-blue-500/20">
                {candidate.roleTitle}
              </span>
              {candidate.moreRolesCount && candidate.moreRolesCount > 0 && (
                <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">
                  +{candidate.moreRolesCount} more
                </span>
              )}
            </div>
          </div>

          {/* Sub Info */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs font-medium text-slate-600">
            <div className="flex items-center gap-1.5">
              <svg
                className="h-4 w-4 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 14l9-5-9-5-9 5 9 5z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0112 20.055a11.952 11.952 0 01-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
                />
              </svg>
              <span>{candidate.university}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <svg
                className="h-4 w-4 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              <span>{candidate.yearsOfExperience} years of experience</span>
            </div>
          </div>

          {/* Skill Badges */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {candidate.skills.map((skill, index) => (
              <span
                key={index}
                className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
              >
                {skill}
              </span>
            ))}
            {candidate.moreSkillsCount && candidate.moreSkillsCount > 0 && (
              <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-500">
                +{candidate.moreSkillsCount} more
              </span>
            )}
          </div>

          {/* Recent Companies */}
          {candidate.recentCompanies.length > 0 && (
            <div className="flex items-center gap-2 pt-1 text-xs">
              <span className="font-semibold text-slate-400">Recent:</span>
              <div className="flex flex-wrap gap-1.5">
                {candidate.recentCompanies.map((company, index) => (
                  <span
                    key={index}
                    className="rounded-md bg-indigo-50/80 px-2.5 py-0.5 text-xs font-bold text-indigo-700"
                  >
                    {company}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Candidate Summary */}
          <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
            {candidate.summary}
          </p>
        </div>

        {/* Right Score & Actions */}
        <div className="flex shrink-0 items-center justify-between border-t border-slate-100 pt-4 lg:flex-col lg:items-end lg:justify-start lg:border-t-0 lg:pt-0">
          {/* Radial Donut AI Score */}
          <div className="flex flex-col items-center">
            <div className="relative flex h-16 w-16 items-center justify-center">
              <svg
                className="h-16 w-16 -rotate-90 transform"
                viewBox="0 0 36 36"
              >
                <path
                  className="text-slate-100"
                  strokeWidth="3.5"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="text-blue-600 transition-all duration-1000 ease-out"
                  strokeDasharray={`${candidate.aiScore}, 100`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <span className="absolute text-lg font-extrabold text-slate-900">
                {candidate.aiScore}
              </span>
            </div>
            <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              AI SCORE
            </span>
          </div>

          {/* Action Toolbar */}
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleStar?.(candidate.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-amber-500 transition"
              title="Bookmark"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onDownload?.(candidate.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 transition"
              title="Download CV"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onShare?.(candidate.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 transition"
              title="Share"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onDelete?.(candidate.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 transition"
              title="Delete"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          </div>

          <div className="mt-3 flex flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={() => onViewDetails?.(candidate.id)}
              className="rounded-full border border-blue-500 bg-white px-5 py-1 text-xs font-bold text-blue-600 transition hover:bg-blue-600 hover:text-white"
            >
              Details
            </button>
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <svg
                className="h-3 w-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              {candidate.updatedAt}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
