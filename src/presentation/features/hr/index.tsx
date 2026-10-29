import HrPipelineOverview from './components/HrPipelineOverview'

export default function HrWorkspacePage() {
  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 font-sans space-y-6">
      {/* HR Header Banner */}
      <div className="rounded-2xl border border-stone-200/90 bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 p-6 text-white shadow-md relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-stone-850 px-3 py-1 text-xs font-semibold text-sky-300 border border-stone-700/60 mb-2">
              <span className="h-2 w-2 rounded-full bg-sky-400 animate-pulse" />
              Không gian Tuyển dụng & Vận hành (HR Recruiter Workspace)
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Quy Trình Pipeline Tuyển Dụng & Ứng Viên
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
              Theo dõi toàn bộ phễu tuyển dụng theo thời gian thực: tiếp nhận hồ
              sơ, đối soát tiêu chuẩn JD bằng AI, điều phối lịch phỏng vấn và
              phát hành offer.
            </p>
          </div>
        </div>
      </div>

      {/* Pipeline Overview */}
      <HrPipelineOverview />
    </main>
  )
}

export { default as HrPipelineOverview } from './components/HrPipelineOverview'
