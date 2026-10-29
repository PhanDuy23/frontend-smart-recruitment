import LoggerService from '@/infrastructure/services/LoggerServiceImpl'
import { useState, useMemo } from 'react'
import ScorecardModal, { type InterviewCandidate } from './ScorecardModal'

const MOCK_INTERVIEWS: InterviewCandidate[] = [
  {
    id: 'int-001',
    candidateName: 'Nguyễn Văn An',
    email: 'an.nguyen@example.com',
    phone: '0901234567',
    position: 'Senior Backend Engineer (Go/NodeJS)',
    interviewDate: '28/10/2026',
    interviewTime: '14:30 - 15:30',
    interviewType: 'Online Google Meet',
    status: 'pending_evaluation',
  },
  {
    id: 'int-002',
    candidateName: 'Trần Thị Thu Thảo',
    email: 'thao.tran@example.com',
    phone: '0912345678',
    position: 'Senior Frontend Developer (React)',
    interviewDate: '28/10/2026',
    interviewTime: '16:00 - 17:00',
    interviewType: 'Trực tiếp tại văn phòng',
    status: 'pending_evaluation',
  },
  {
    id: 'int-003',
    candidateName: 'Lê Hoàng Minh',
    email: 'minh.le@example.com',
    phone: '0987654321',
    position: 'DevOps / SRE Specialist',
    interviewDate: '26/10/2026',
    interviewTime: '10:00 - 11:00',
    interviewType: 'Online Google Meet',
    status: 'evaluated',
    score: 9,
    strengths:
      'Kiến thức sâu về Kubernetes cluster, CI/CD pipeline GitOps với ArgoCD rất vững.',
    weaknesses: 'Chưa có nhiều kinh nghiệm trực tiếp với cloud GCP.',
    recommendation: 'PASS',
  },
  {
    id: 'int-004',
    candidateName: 'Phạm Đức Duy',
    email: 'duy.pham@example.com',
    phone: '0978123456',
    position: 'Fullstack Software Engineer',
    interviewDate: '30/10/2026',
    interviewTime: '09:30 - 10:30',
    interviewType: 'Online Google Meet',
    status: 'upcoming',
  },
]

export default function InterviewListView() {
  const [interviews, setInterviews] = useState<InterviewCandidate[]>(() => {
    const saved = localStorage.getItem('mock_interviewer_list')
    if (saved) {
      try {
        return JSON.parse(saved)
      } catch (e) {
        new LoggerService().error(
          'Failed to parse interviews from localStorage',
          e,
        )
      }
    }
    return MOCK_INTERVIEWS
  })

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending_evaluation' | 'evaluated' | 'upcoming'
  >('all')
  const [selectedCandidate, setSelectedCandidate] =
    useState<InterviewCandidate | null>(null)
  const [isScorecardOpen, setIsScorecardOpen] = useState(false)

  const handleSaveScorecard = (
    candidateId: string,
    scorecardData: {
      score: number
      strengths: string
      weaknesses: string
      notes: string
      recommendation: 'PASS' | 'FAIL' | 'RE_INTERVIEW'
    },
  ) => {
    const updated = interviews.map((item) => {
      if (item.id === candidateId) {
        return {
          ...item,
          status: 'evaluated' as const,
          ...scorecardData,
        }
      }
      return item
    })
    setInterviews(updated)
    localStorage.setItem('mock_interviewer_list', JSON.stringify(updated))
  }

  const filteredList = useMemo(() => {
    return interviews.filter((item) => {
      const matchSearch =
        item.candidateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.position.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.email.toLowerCase().includes(searchTerm.toLowerCase())
      const matchStatus = statusFilter === 'all' || item.status === statusFilter
      return matchSearch && matchStatus
    })
  }, [interviews, searchTerm, statusFilter])

  const stats = useMemo(() => {
    const total = interviews.length
    const pending = interviews.filter(
      (i) => i.status === 'pending_evaluation',
    ).length
    const evaluated = interviews.filter((i) => i.status === 'evaluated').length
    const upcoming = interviews.filter((i) => i.status === 'upcoming').length
    return { total, pending, evaluated, upcoming }
  }, [interviews])

  return (
    <div className="space-y-6">
      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Tổng buổi phân công
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
            {stats.total}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/90 bg-amber-50/50 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Chờ điền Scorecard
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-amber-900 flex items-center gap-2">
            <span>{stats.pending}</span>
            {stats.pending > 0 && (
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900">
                Cần xử lý
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/50 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Đã hoàn thành đánh giá
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-emerald-900">
            {stats.evaluated}
          </div>
        </div>

        <div className="rounded-2xl border border-sky-200/90 bg-sky-50/50 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
            Lịch sắp diễn ra
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-sky-900">
            {stats.upcoming}
          </div>
        </div>
      </div>

      {/* Filter and Table Container */}
      <div className="rounded-2xl border border-stone-200/90 bg-white shadow-sm overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-4 sm:p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <svg
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400"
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
            <input
              type="text"
              placeholder="Tìm theo tên ứng viên, vị trí, email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 bg-stone-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-stone-200 transition"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-stone-500 hidden sm:inline">
              Lọc trạng thái:
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="rounded-xl border border-stone-200 bg-stone-50/40 px-3 py-2 text-xs sm:text-sm text-stone-700 font-medium focus:outline-none focus:ring-2 focus:ring-stone-200"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="pending_evaluation">Chờ đánh giá</option>
              <option value="evaluated">Đã đánh giá</option>
              <option value="upcoming">Sắp diễn ra</option>
            </select>
          </div>
        </div>

        {/* Interviews Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm text-stone-700">
            <thead className="bg-stone-50/80 text-[11px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200/80">
              <tr>
                <th className="px-5 py-3.5">Ứng viên & Vị trí</th>
                <th className="px-5 py-3.5">Thời gian & Hình thức</th>
                <th className="px-5 py-3.5">Trạng thái</th>
                <th className="px-5 py-3.5">Đánh giá kỹ thuật</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-stone-400">
                    <p className="font-semibold text-sm">
                      Không tìm thấy ứng viên phỏng vấn phù hợp
                    </p>
                    <p className="text-xs mt-1">
                      Vui lòng thử tìm kiếm với từ khóa khác
                    </p>
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-stone-50/60 transition group"
                  >
                    <td className="px-5 py-4">
                      <div className="font-bold text-stone-900">
                        {item.candidateName}
                      </div>
                      <div className="text-xs font-medium text-stone-500 mt-0.5">
                        {item.position}
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5 font-mono">
                        {item.email}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-stone-800">
                        {item.interviewTime}
                      </div>
                      <div className="text-xs text-stone-500">
                        {item.interviewDate}
                      </div>
                      <div className="inline-block mt-1 text-[11px] text-stone-500 bg-stone-100 px-2 py-0.5 rounded-md">
                        {item.interviewType}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {item.status === 'pending_evaluation' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                          Chờ đánh giá
                        </span>
                      )}
                      {item.status === 'evaluated' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Đã đánh giá
                        </span>
                      )}
                      {item.status === 'upcoming' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200/80">
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                          Sắp diễn ra
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {item.status === 'evaluated' ? (
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-emerald-700">
                              {item.score}/10
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                item.recommendation === 'PASS'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.recommendation === 'RE_INTERVIEW'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {item.recommendation}
                            </span>
                          </div>
                          {item.strengths && (
                            <p className="text-[11px] text-stone-500 line-clamp-1 mt-0.5 max-w-xs">
                              {item.strengths}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-stone-400 italic text-xs">
                          Chưa có kết quả
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCandidate(item)
                          setIsScorecardOpen(true)
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition shadow-sm ${
                          item.status === 'pending_evaluation'
                            ? 'bg-stone-900 text-white hover:bg-stone-800'
                            : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                        }`}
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
                            strokeWidth="2"
                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                          />
                        </svg>
                        <span>
                          {item.status === 'evaluated'
                            ? 'Xem lại'
                            : 'Điền Scorecard'}
                        </span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scorecard Modal */}
      <ScorecardModal
        isOpen={isScorecardOpen}
        candidate={selectedCandidate}
        onClose={() => {
          setIsScorecardOpen(false)
          setSelectedCandidate(null)
        }}
        onSubmitScorecard={handleSaveScorecard}
      />
    </div>
  )
}
