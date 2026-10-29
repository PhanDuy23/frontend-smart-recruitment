import { useState } from 'react'
import { Link } from '@tanstack/react-router'

interface CandidatePipelineItem {
  id: string
  name: string
  position: string
  appliedDate: string
  stage: 'new' | 'screening' | 'interview' | 'offer' | 'hired'
  matchScore: number
  interviewer?: string
}

const INITIAL_PIPELINE: CandidatePipelineItem[] = [
  {
    id: 'cand-001',
    name: 'Nguyễn Văn An',
    position: 'Senior Backend Engineer (Go/NodeJS)',
    appliedDate: '24/10/2026',
    stage: 'interview',
    matchScore: 92,
    interviewer: 'Phạm Minh Trí',
  },
  {
    id: 'cand-002',
    name: 'Trần Thị Thu Thảo',
    position: 'Senior Frontend Developer (React)',
    appliedDate: '25/10/2026',
    stage: 'interview',
    matchScore: 88,
    interviewer: 'Lê Hoàng Nam',
  },
  {
    id: 'cand-003',
    name: 'Lê Hoàng Minh',
    position: 'DevOps / SRE Specialist',
    appliedDate: '20/10/2026',
    stage: 'offer',
    matchScore: 95,
  },
  {
    id: 'cand-004',
    name: 'Phạm Đức Duy',
    position: 'Fullstack Software Engineer',
    appliedDate: '26/10/2026',
    stage: 'screening',
    matchScore: 78,
  },
  {
    id: 'cand-005',
    name: 'Võ Thanh Tùng',
    position: 'AI / Machine Learning Engineer',
    appliedDate: '27/10/2026',
    stage: 'new',
    matchScore: 84,
  },
  {
    id: 'cand-006',
    name: 'Đặng Mai Phương',
    position: 'Product Designer (UI/UX)',
    appliedDate: '15/10/2026',
    stage: 'hired',
    matchScore: 90,
  },
]

const STAGE_CONFIG = {
  new: {
    label: 'Mới tiếp nhận',
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
  },
  screening: {
    label: 'Đang thẩm định AI',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  interview: {
    label: 'Vòng phỏng vấn',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  offer: {
    label: 'Đã gửi Offer',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  hired: {
    label: 'Đã tuyển',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
}

export default function HrPipelineOverview() {
  const [candidates] = useState<CandidatePipelineItem[]>(INITIAL_PIPELINE)
  const [activeStage, setActiveStage] = useState<string>('all')

  const filteredCandidates = candidates.filter(
    (c) => activeStage === 'all' || c.stage === activeStage,
  )

  const counts = {
    all: candidates.length,
    new: candidates.filter((c) => c.stage === 'new').length,
    screening: candidates.filter((c) => c.stage === 'screening').length,
    interview: candidates.filter((c) => c.stage === 'interview').length,
    offer: candidates.filter((c) => c.stage === 'offer').length,
    hired: candidates.filter((c) => c.stage === 'hired').length,
  }

  return (
    <div className="space-y-6">
      {/* 4 Pipeline Stat Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Tổng hồ sơ đang xử lý
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
            {counts.all}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/90 bg-amber-50/50 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
            Cần thẩm định AI & CV Hub
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-amber-900">
            {counts.screening + counts.new}
          </div>
        </div>

        <div className="rounded-2xl border border-sky-200/90 bg-sky-50/50 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
            Đang trong vòng phỏng vấn
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-sky-900">
            {counts.interview}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/50 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Offer & Nhận việc
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-emerald-900">
            {counts.offer + counts.hired}
          </div>
        </div>
      </div>

      {/* Pipeline Filter Bar & Table */}
      <div className="rounded-2xl border border-stone-200/90 bg-white shadow-sm overflow-hidden">
        {/* Stage Filter Buttons */}
        <div className="p-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3 bg-stone-50/50">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveStage('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeStage === 'all'
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
              }`}
            >
              Tất cả ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setActiveStage('new')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeStage === 'new'
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
              }`}
            >
              Mới ({counts.new})
            </button>
            <button
              type="button"
              onClick={() => setActiveStage('screening')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeStage === 'screening'
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
              }`}
            >
              Thẩm định ({counts.screening})
            </button>
            <button
              type="button"
              onClick={() => setActiveStage('interview')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeStage === 'interview'
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
              }`}
            >
              Phỏng vấn ({counts.interview})
            </button>
            <button
              type="button"
              onClick={() => setActiveStage('offer')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeStage === 'offer'
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
              }`}
            >
              Offer ({counts.offer})
            </button>
          </div>

          <Link
            to="/cv-hub"
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 text-white px-3.5 py-1.5 text-xs font-bold shadow-sm hover:bg-stone-800 transition"
          >
            <span>Mở kho CV Hub</span>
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
                d="M14 5l7 7m0 0l-7 7m7-7H3"
              />
            </svg>
          </Link>
        </div>

        {/* Pipeline Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm text-stone-700">
            <thead className="bg-stone-50/80 text-[11px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200/80">
              <tr>
                <th className="px-5 py-3.5">Ứng viên & Vị trí ứng tuyển</th>
                <th className="px-5 py-3.5">Giai đoạn Pipeline</th>
                <th className="px-5 py-3.5">Độ khớp AI</th>
                <th className="px-5 py-3.5">Ngày nộp hồ sơ</th>
                <th className="px-5 py-3.5 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredCandidates.map((item) => {
                const stageInfo = STAGE_CONFIG[item.stage]
                return (
                  <tr key={item.id} className="hover:bg-stone-50/60 transition">
                    <td className="px-5 py-4">
                      <div className="font-bold text-stone-900">
                        {item.name}
                      </div>
                      <div className="text-xs font-medium text-stone-500 mt-0.5">
                        {item.position}
                      </div>
                      {item.interviewer && (
                        <div className="text-[11px] text-stone-400 mt-0.5">
                          Interviewer:{' '}
                          <span className="font-semibold text-stone-600">
                            {item.interviewer}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${stageInfo.badgeClass}`}
                      >
                        {stageInfo.label}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              item.matchScore >= 90
                                ? 'bg-emerald-500'
                                : item.matchScore >= 80
                                  ? 'bg-sky-500'
                                  : 'bg-amber-500'
                            }`}
                            style={{ width: `${item.matchScore}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold text-xs text-stone-800">
                          {item.matchScore}%
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-stone-500 font-mono text-xs">
                      {item.appliedDate}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to="/cv-hub"
                        className="inline-flex items-center gap-1 rounded-xl bg-stone-100 hover:bg-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-800 transition"
                      >
                        <span>Xem chi tiết hồ sơ</span>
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
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
