import InterviewListView from './components/InterviewListView'

export default function InterviewerPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 font-sans space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-stone-200/90 bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 p-6 text-white shadow-md relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-stone-850 px-3 py-1 text-xs font-semibold text-emerald-300 border border-stone-700/60 mb-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Không gian Người phỏng vấn kỹ thuật (Technical Interviewer
              Workspace)
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Lịch Phỏng Vấn & Đánh Giá Ứng Viên (Scorecard)
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
              Theo dõi danh sách các buổi phỏng vấn kỹ thuật được phân công,
              chấm điểm chuyên môn và gửi nhận xét đánh giá trực tiếp cho ban
              tuyển dụng.
            </p>
          </div>
        </div>
      </div>

      {/* Main Interview Table View */}
      <InterviewListView />
    </main>
  )
}

export { default as InterviewListView } from './components/InterviewListView'
export { default as ScorecardModal } from './components/ScorecardModal'
