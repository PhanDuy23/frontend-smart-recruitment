import { useState, useMemo } from 'react'
import { useJdManagement } from '@/presentation/hooks/jd/useJdManagement'
import type {
  JobDescription,
  CreateJdInput,
} from '@/domain/models/JobDescription'
import CreateJdModal from './CreateJdModal'
import JdDetailModal from './JdDetailModal'
import { Link } from '@tanstack/react-router'

interface JdManagementViewProps {
  onOpenCreateModal?: () => void
}

export default function JdManagementView({
  onOpenCreateModal,
}: JdManagementViewProps) {
  const { jds, createJd, deleteJd, toggleJdStatus } = useJdManagement()

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [selectedJd, setSelectedJd] = useState<JobDescription | null>(null)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedDept, setSelectedDept] = useState<string>('all')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')

  const departments = useMemo(() => {
    const list = Array.from(new Set(jds.map((j) => j.department || 'Chung')))
    return list
  }, [jds])

  const filteredJds = useMemo(() => {
    return jds.filter((jd) => {
      const matchSearch =
        !searchTerm.trim() ||
        jd.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (jd.department || '')
          .toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        (Array.isArray(jd.requirements.skills)
          ? jd.requirements.skills.some((s) =>
              s.toLowerCase().includes(searchTerm.toLowerCase()),
            )
          : jd.requirements.skills
              .toLowerCase()
              .includes(searchTerm.toLowerCase()))

      const matchDept = selectedDept === 'all' || jd.department === selectedDept
      const matchStatus =
        selectedStatus === 'all' || jd.status === selectedStatus

      return matchSearch && matchDept && matchStatus
    })
  }, [jds, searchTerm, selectedDept, selectedStatus])

  // Summary Metrics
  const stats = useMemo(() => {
    const total = jds.length
    const active = jds.filter((j) => j.status === 'active').length
    const drafts = jds.filter((j) => j.status === 'draft').length
    const totalApps = jds.reduce(
      (sum, j) => sum + (j.totalApplications || 0),
      0,
    )
    const totalMatched = jds.reduce(
      (sum, j) => sum + (j.matchedCandidatesCount || 0),
      0,
    )

    return { total, active, drafts, totalApps, totalMatched }
  }, [jds])

  const handleCreateSubmit = (input: CreateJdInput) => {
    createJd(input)
  }

  const handleOpenCreate = () => {
    if (onOpenCreateModal) {
      onOpenCreateModal()
    } else {
      setIsCreateModalOpen(true)
    }
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Hiring Manager Top Welcome Banner */}
      <div className="rounded-2xl border border-stone-200/90 bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 p-6 text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-stone-700/20 via-transparent to-transparent pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-stone-850 px-3 py-1 text-xs font-semibold text-amber-300 border border-stone-700/60 mb-2">
              <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
              Không gian làm việc của Hiring Manager (HM Workspace)
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Quản lý JD & Phiên tuyển dụng
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
              Thiết lập bản mô tả công việc (JD), định nghĩa tiêu chuẩn kỹ năng,
              kinh nghiệm và ngoại ngữ để hệ thống AI tự động so khớp và sàng
              lọc ứng viên phù hợp.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-xs sm:text-sm font-bold text-stone-900 shadow-md hover:bg-stone-100 hover:shadow-lg active:scale-[0.98] transition shrink-0"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
                d="M12 4v16m8-8H4"
              />
            </svg>
            <span>Tạo JD phiên mới</span>
          </button>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total JDs */}
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Tổng số JD
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-100 text-stone-700 border border-stone-200">
              <svg
                className="w-4 h-4"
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
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
            {stats.total}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-400">
            Vị trí đã tạo trong hệ thống
          </p>
        </div>

        {/* Active Sessions */}
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Đang mở tuyển
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60">
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-700">
            {stats.active}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-400">
            Phiên đang tiếp nhận CV
          </p>
        </div>

        {/* Total Candidate pool */}
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Hồ sơ ứng tuyển
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700 border border-sky-200/60">
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-sky-700">
            {stats.totalApps}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-400">
            Đã nộp cho các phiên
          </p>
        </div>

        {/* High Match Candidates */}
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Khớp tiêu chuẩn JD
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200/60">
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M13 10V3L4 14h7v7l9-11h-7z"
                />
              </svg>
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-amber-700">
            {stats.totalMatched}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-400">
            Ứng viên điểm Match &gt; 80%
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-stone-400">
              <svg
                className="h-4 w-4"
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
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tiêu đề JD, kỹ năng hoặc phòng ban..."
              className="w-full rounded-xl border border-stone-200 bg-white pl-10 pr-4 py-2 text-xs text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
            />
          </div>

          {/* Department & Status Filters */}
          <div className="flex items-center gap-2">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
            >
              <option value="all">Tất cả phòng ban</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang mở tuyển</option>
              <option value="draft">Bản nháp</option>
              <option value="closed">Đã đóng</option>
            </select>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-stone-800 active:scale-[0.98] transition"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                  d="M12 4v16m8-8H4"
                />
              </svg>
              <span>+ Tạo JD</span>
            </button>
          </div>
        </div>
      </div>

      {/* List of JDs */}
      {filteredJds.length === 0 ? (
        <div className="rounded-2xl border border-stone-200/80 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-400 mb-3">
            <svg
              className="w-7 h-7"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <h3 className="text-sm font-bold text-stone-800">
            Không tìm thấy JD nào phù hợp
          </h3>
          <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
            Thử thay đổi bộ lọc hoặc tạo một bản mô tả công việc (JD) mới cho
            đợt tuyển dụng.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-stone-800 transition"
          >
            + Tạo JD mới ngay
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredJds.map((jd) => (
            <div
              key={jd.id}
              className="rounded-2xl border border-stone-200/85 bg-white p-5 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] hover:border-stone-300 hover:shadow-md transition flex flex-col justify-between group"
            >
              <div>
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide ${
                          jd.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : jd.status === 'draft'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-stone-100 text-stone-600 border border-stone-200'
                        }`}
                      >
                        {jd.status === 'active'
                          ? '● Đang mở tuyển'
                          : jd.status === 'draft'
                            ? '○ Bản nháp'
                            : '✕ Đã đóng'}
                      </span>
                      <span className="text-xs text-stone-400 font-mono">
                        {jd.department}
                      </span>
                    </div>

                    <h2
                      onClick={() => setSelectedJd(jd)}
                      className="text-base font-bold text-stone-900 mt-1 hover:text-stone-700 cursor-pointer transition line-clamp-1"
                    >
                      {jd.title}
                    </h2>
                  </div>

                  {/* Actions dropdown / status */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleJdStatus(jd.id)}
                      title={
                        jd.status === 'active'
                          ? 'Tạm đóng phiên tuyển dụng'
                          : 'Kích hoạt lại phiên'
                      }
                      className="text-stone-400 hover:text-stone-700 p-1.5 rounded-lg hover:bg-stone-100 transition text-xs"
                    >
                      {jd.status === 'active' ? 'Đóng phiên' : 'Mở lại'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteJd(jd.id)}
                      title="Xóa JD"
                      className="text-stone-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-stone-100 transition"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Sub-meta */}
                <div className="mt-2 flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-stone-500">
                  <span className="flex items-center gap-1">
                    <svg
                      className="w-3.5 h-3.5 text-stone-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                    {jd.location || 'Hà Nội (Hybrid)'}
                  </span>
                  <span>&bull;</span>
                  <span>
                    Cần tuyển: <strong>{jd.headcount}</strong> người
                  </span>
                  <span>&bull;</span>
                  <span>Hạn: {jd.deadline || 'Không giới hạn'}</span>
                </div>

                {/* Mô tả công việc snippet */}
                <p className="mt-3 text-xs text-stone-600 line-clamp-2 leading-relaxed">
                  {jd.description}
                </p>

                {/* Yêu cầu: Kỹ năng */}
                <div className="mt-3.5 space-y-1">
                  <p className="text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                    + Kĩ năng:
                  </p>
                  <p className="text-xs text-stone-700 line-clamp-2 bg-stone-50/80 p-2 rounded-lg border border-stone-200/60 leading-relaxed">
                    {Array.isArray(jd.requirements.skills)
                      ? jd.requirements.skills.join(', ')
                      : jd.requirements.skills}
                  </p>
                </div>

                {/* Yêu cầu: Kinh nghiệm & Ngoại ngữ */}
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs rounded-xl bg-stone-50/70 p-2.5 border border-stone-200/70">
                  <div>
                    <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                      + Kinh nghiệm:
                    </span>
                    <span className="text-stone-800 font-medium line-clamp-1 mt-0.5 text-[11px]">
                      {jd.requirements.experience}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                      + Ngoại ngữ:
                    </span>
                    <span className="text-sky-800 font-medium line-clamp-1 mt-0.5 text-[11px]">
                      {Array.isArray(jd.requirements.languages)
                        ? jd.requirements.languages.join(', ')
                        : jd.requirements.languages || 'Không yêu cầu'}
                    </span>
                  </div>
                </div>

                {/* Ghi chú */}
                {jd.notes && (
                  <div className="mt-2.5 text-[11px] text-stone-500 line-clamp-1 italic bg-amber-50/50 px-2 py-1 rounded-lg border border-amber-200/50">
                    <span className="font-semibold text-amber-800">
                      Ghi chú:
                    </span>{' '}
                    {jd.notes}
                  </div>
                )}
              </div>

              {/* Card Footer: Metrics & Links */}
              <div className="mt-4 pt-3 border-t border-stone-200/80 flex items-center justify-between">
                <div className="flex items-center gap-3 text-xs">
                  <div>
                    <span className="text-stone-400 text-[11px]">
                      Ứng tuyển:
                    </span>{' '}
                    <strong className="text-stone-900">
                      {jd.totalApplications || 0}
                    </strong>
                  </div>
                  <div>
                    <span className="text-stone-400 text-[11px]">
                      Match cao:
                    </span>{' '}
                    <strong className="text-emerald-700">
                      {jd.matchedCandidatesCount || 0}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedJd(jd)}
                    className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 shadow-2xs transition"
                  >
                    Xem chi tiết
                  </button>

                  <Link
                    to="/cv-hub"
                    className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 shadow-2xs transition"
                  >
                    <span>Lọc CV</span>
                    <svg
                      className="w-3.5 h-3.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create JD Modal */}
      <CreateJdModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateSubmit}
      />

      {/* View JD Detail Modal */}
      <JdDetailModal
        jd={selectedJd}
        isOpen={!!selectedJd}
        onClose={() => setSelectedJd(null)}
      />
    </div>
  )
}
