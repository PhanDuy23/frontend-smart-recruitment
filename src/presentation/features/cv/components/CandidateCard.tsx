import { useState, type MouseEvent } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import { formatDateTime } from '../cvHelpers'
import { toast } from 'sonner'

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
  interviewSchedule?: string | null
  fileName?: string | null
}

const PROCESSING_BADGE: Record<string, { label: string; cls: string }> = {
  pending: {
    label: 'Chờ xử lý',
    cls: 'text-sky-700 dark:text-sky-400 bg-sky-500/10 dark:bg-sky-500/15 border border-sky-500/20',
  },
  processing: {
    label: 'Đang xử lý',
    cls: 'text-violet-700 dark:text-violet-400 bg-violet-500/10 dark:bg-violet-500/15 border border-violet-500/20',
  },
  failed: {
    label: 'Xử lý lỗi',
    cls: 'text-rose-700 dark:text-rose-400 bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/20',
  },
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
        badgeClass:
          'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20',
        dotClass: 'bg-emerald-500',
      }
    case 'draft':
      return {
        label: 'Bản nháp',
        badgeClass:
          'bg-slate-500/10 dark:bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/20',
        dotClass: 'bg-slate-400',
      }
    case 'archived':
      return {
        label: 'Lưu trữ',
        badgeClass:
          'bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/20',
        dotClass: 'bg-amber-500',
      }
    case 'cv_passed':
      return {
        label: 'Đạt vòng CV',
        badgeClass:
          'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20',
        dotClass: 'bg-emerald-500',
      }
    case 'cv_failed':
      return {
        label: 'Không đạt CV',
        badgeClass:
          'bg-rose-500/10 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20',
        dotClass: 'bg-rose-500',
      }
    case 'interview_passed':
      return {
        label: 'Đạt phỏng vấn',
        badgeClass:
          'bg-teal-500/10 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400 border border-teal-500/20',
        dotClass: 'bg-teal-500',
      }
    case 'interview_failed':
      return {
        label: 'Trượt phỏng vấn',
        badgeClass:
          'bg-rose-500/10 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20',
        dotClass: 'bg-rose-500',
      }
    case 'rejected':
      return {
        label: 'Từ chối',
        badgeClass:
          'bg-rose-500/10 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20',
        dotClass: 'bg-rose-500',
      }
    case 'hired':
      return {
        label: 'Đã tuyển dụng',
        badgeClass:
          'bg-sky-500/10 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400 border border-sky-500/20',
        dotClass: 'bg-sky-500',
      }
    default:
      return {
        label: status,
        badgeClass:
          'bg-slate-500/10 dark:bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/20',
        dotClass: 'bg-slate-400',
      }
  }
}

export default function CandidateCard({
  candidate,
  onClick,
}: CandidateCardProps) {
  const { cvRepository } = useRepository()
  const [isDownloading, setIsDownloading] = useState(false)
  const statusBadge = getStatusBadge(candidate.status)

  const handleDownload = async (e: MouseEvent) => {
    e.stopPropagation()
    setIsDownloading(true)
    try {
      const blob = await cvRepository.downloadCvFile(candidate.id)
      const downloadName =
        candidate.fileName ||
        `${candidate.fullName.replace(/\s+/g, '_')}_CV.pdf`
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = downloadName
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success('Đã tải tệp CV thành công!')
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể tải tệp CV.',
      )
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div
      onClick={() => onClick?.(candidate.id)}
      className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-5 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] dark:shadow-none transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 dark:hover:border-emerald-500/40 hover:shadow-[0_8px_20px_-4px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_8px_20px_-4px_rgba(0,0,0,0.4)] cursor-pointer select-none"
    >
      <div className="space-y-3">
        {/* Top Header: Candidate Name & Status Badge & Download Button */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight truncate transition-colors group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
              {candidate.fullName}
            </h3>
            {/* Role Title */}
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {candidate.roleTitle}
            </p>
            {candidate.currentWork && (
              <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500 truncate">
                {candidate.currentWork}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Status Badge */}
            {statusBadge && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider ${statusBadge.badgeClass}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${statusBadge.dotClass}`}
                />
                {statusBadge.label}
              </span>
            )}

            {/* Quick Download Button */}
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              title="Tải tệp CV về máy tính"
              className="p-1 rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-[#1C2638] transition cursor-pointer disabled:opacity-50"
            >
              <svg
                className={`w-4 h-4 ${isDownloading ? 'animate-bounce text-emerald-500' : ''}`}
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
          </div>
        </div>

        {/* Experience, Level & Interview Schedule Row */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {candidate.yearsOfExperience !== undefined &&
            candidate.yearsOfExperience !== null && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-[#0E1522] border border-slate-200/60 dark:border-[#222E42] px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <svg
                  className="h-3 w-3 text-slate-500 dark:text-slate-400"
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
            <span className="inline-flex items-center rounded-md bg-indigo-500/10 dark:bg-indigo-500/15 border border-indigo-500/20 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">
              {candidate.level}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-md bg-slate-50 dark:bg-[#0E1522] border border-slate-200/60 dark:border-[#222E42] px-2 py-0.5 text-[11px] font-medium text-slate-400">
              Chưa phân cấp
            </span>
          )}

          {candidate.interviewSchedule && (
            <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/10 dark:bg-teal-500/15 border border-teal-500/20 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-teal-700 dark:text-teal-300">
              📅 {formatDateTime(candidate.interviewSchedule)}
            </span>
          )}

          {candidate.processingStatus &&
            PROCESSING_BADGE[candidate.processingStatus] && (
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider ${PROCESSING_BADGE[candidate.processingStatus].cls}`}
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
                className="inline-flex items-center rounded-full bg-slate-100 dark:bg-[#0E1522] border border-slate-200/60 dark:border-[#222E42] px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors group-hover:bg-slate-200/70 dark:group-hover:bg-[#1A2333]"
              >
                {skill}
              </span>
            ))
          ) : (
            <span className="text-xs italic text-slate-400">
              Chưa có kỹ năng
            </span>
          )}
          {candidate.skills && candidate.skills.length > 4 && (
            <span className="inline-flex items-center rounded-full bg-slate-50 dark:bg-[#0E1522] border border-slate-200/60 dark:border-[#222E42] px-2 py-0.5 text-[11px] font-medium text-slate-400">
              +{candidate.skills.length - 4}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
