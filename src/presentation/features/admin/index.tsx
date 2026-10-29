import { useState } from 'react'
import UserManagementView from './components/UserManagementView'
import CreateUserModal from './components/CreateUserModal'

export default function AdminPage() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)

  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 font-sans space-y-6">
      {/* Admin Top Header Banner */}
      <div className="rounded-2xl border border-stone-200/90 bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 p-6 text-white shadow-md relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-stone-850 px-3 py-1 text-xs font-semibold text-rose-300 border border-stone-700/60 mb-2">
              <span className="h-2 w-2 rounded-full bg-rose-400 animate-pulse" />
              Không gian quản trị hệ thống (Admin Workspace)
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Quản trị người dùng & Phân quyền
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
              Quản lý danh sách nhân sự nội bộ, phân quyền vai trò (Admin, HR
              Manager, HR Recruiter, Hiring Manager, Technical Interviewer) và
              kiểm soát trạng thái hoạt động tài khoản.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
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
            <span>+ Thêm tài khoản mới</span>
          </button>
        </div>
      </div>

      {/* User Management View */}
      <UserManagementView
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
      />

      {/* Create User Modal */}
      <CreateUserModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </main>
  )
}
