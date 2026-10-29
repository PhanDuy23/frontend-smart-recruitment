import type { JobDescription } from '@/domain/models/JobDescription'
import { Link } from '@tanstack/react-router'

interface JdDetailModalProps {
  jd: JobDescription | null
  isOpen: boolean
  onClose: () => void
}

export default function JdDetailModal({
  jd,
  isOpen,
  onClose,
}: JdDetailModalProps) {
  if (!isOpen || !jd) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-900/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="flex flex-col w-full max-w-3xl max-h-[90vh] rounded-2xl border border-stone-200/90 bg-white shadow-2xl font-sans overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200/80 bg-stone-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-800 border border-stone-200 font-bold text-sm">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-stone-900">
                  {jd.title}
                </h2>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    jd.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : jd.status === 'draft'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-stone-100 text-stone-600 border border-stone-200'
                  }`}
                >
                  {jd.status === 'active'
                    ? 'Đang mở tuyển'
                    : jd.status === 'draft'
                      ? 'Bản nháp'
                      : 'Đã đóng'}
                </span>
              </div>
              <p className="text-xs text-stone-500 font-mono mt-0.5">
                {jd.department} &bull; {jd.location} &bull; Số lượng:{' '}
                {jd.headcount} người &bull; Hạn: {jd.deadline}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 p-1.5 rounded-lg hover:bg-stone-200/60 transition"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-stone-200/80 bg-stone-50/70 p-3.5 text-center">
            <div>
              <span className="text-[11px] text-stone-500 font-medium">
                Hồ sơ đã nộp
              </span>
              <p className="text-xl font-bold text-stone-900 mt-0.5">
                {jd.totalApplications || 0}
              </p>
            </div>
            <div className="border-x border-stone-200">
              <span className="text-[11px] text-stone-500 font-medium">
                Hồ sơ Match cao
              </span>
              <p className="text-xl font-bold text-emerald-700 mt-0.5">
                {jd.matchedCandidatesCount || 0}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-stone-500 font-medium">
                Quản lý phiên (HM)
              </span>
              <p className="text-xs font-semibold text-stone-800 mt-1.5 truncate px-1">
                {jd.hiringManager || 'Hiring Manager'}
              </p>
            </div>
          </div>

          {/* Mô tả công việc */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600 flex items-center gap-1.5">
              <span>📄</span> Mô tả công việc (Job Description)
            </h3>
            <div className="rounded-xl border border-stone-200/80 bg-white p-4 text-xs sm:text-sm text-stone-700 whitespace-pre-line leading-relaxed shadow-xs">
              {jd.description}
            </div>
          </div>

          {/* Yêu cầu ứng viên */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600 flex items-center gap-1.5">
              <span>🎯</span> Yêu cầu ứng viên (Requirements)
            </h3>

            {/* + Kĩ năng */}
            <div className="rounded-xl border border-stone-200/80 bg-stone-50/40 p-4 space-y-1.5">
              <h4 className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <span className="text-amber-600 font-bold">+</span> Kĩ năng
                (Skills):
              </h4>
              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed whitespace-pre-line">
                {Array.isArray(jd.requirements.skills)
                  ? jd.requirements.skills.join(', ')
                  : jd.requirements.skills}
              </p>
            </div>

            {/* + Kinh nghiệm */}
            <div className="rounded-xl border border-stone-200/80 bg-stone-50/40 p-4 space-y-1.5">
              <h4 className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <span className="text-amber-600 font-bold">+</span> Kinh nghiệm
                (Experience):
              </h4>
              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed whitespace-pre-line">
                {jd.requirements.experience}
              </p>
            </div>

            {/* + Ngoại ngữ */}
            <div className="rounded-xl border border-stone-200/80 bg-stone-50/40 p-4 space-y-1.5">
              <h4 className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <span className="text-amber-600 font-bold">+</span> Ngoại ngữ
                (Languages):
              </h4>
              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed whitespace-pre-line">
                {Array.isArray(jd.requirements.languages)
                  ? jd.requirements.languages.join(', ')
                  : jd.requirements.languages || 'Không yêu cầu'}
              </p>
            </div>
          </div>

          {/* Ghi chú */}
          {jd.notes && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600 flex items-center gap-1.5">
                <span>📝</span> Ghi chú phiên tuyển dụng (Notes)
              </h3>
              <div className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-4 text-xs sm:text-sm text-stone-700 whitespace-pre-line leading-relaxed">
                {jd.notes}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-stone-200/80 bg-stone-50/70 shrink-0">
          <Link
            to="/cv-hub"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100 transition shadow-xs"
          >
            <svg
              className="w-4 h-4 text-stone-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <span>Lọc ứng viên trong CV Hub theo JD này</span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-stone-900 px-5 py-2 text-xs font-semibold text-white hover:bg-stone-800 transition shadow-sm"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  )
}
