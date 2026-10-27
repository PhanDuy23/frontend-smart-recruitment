import { useState } from 'react'
import JdManagementView from './components/JdManagementView'
import CreateJdModal from './components/CreateJdModal'
import type { JobDescription } from '@/domain/models/JobDescription'

export default function HiringManagerPage() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  const handleJdCreated = (_newJd: JobDescription) => {
    setRefreshTrigger((prev) => prev + 1)
  }

  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 font-sans space-y-6">
      {/* Hiring Manager Top Header Banner */}
      <div className="rounded-2xl border border-stone-200/90 bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 p-6 text-white shadow-md relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-stone-850 px-3 py-1 text-xs font-semibold text-amber-300 border border-stone-700/60 mb-2">
              <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
              Không gian Quản lý Tuyển dụng (Hiring Manager Workspace)
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Quản lý Yêu cầu Tuyển dụng & Mô tả công việc (JD)
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
              Xây dựng tiêu chuẩn tuyển dụng, định nghĩa chi tiết kỹ năng, kinh nghiệm và ngoại ngữ cho các vị trí kỹ thuật & nghiệp vụ nhằm đối soát CV tự động.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold px-5 py-3 text-xs sm:text-sm shadow-md hover:shadow-lg active:scale-[0.98] transition shrink-0"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
            </svg>
            <span>+ Tạo mô tả công việc (JD)</span>
          </button>
        </div>
      </div>

      {/* Main JD Management View */}
      <JdManagementView
        key={refreshTrigger}
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
      />

      {/* Create JD Modal */}
      <CreateJdModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleJdCreated}
      />
    </main>
  )
}
export { default as JdManagementView } from './components/JdManagementView'
export { default as CreateJdModal } from './components/CreateJdModal'
export { default as JdDetailModal } from './components/JdDetailModal'
