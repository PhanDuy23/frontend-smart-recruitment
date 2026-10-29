import { useState, useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import type { UserRole } from '@/domain/models/Users'
import { ROLE_CONFIGS } from './dashboardConfig'
import DashboardHero from './components/DashboardHero'
import DashboardMetrics from './components/DashboardMetrics'
import ActionItemsWidget from './components/ActionItemsWidget'

// Isolated Actor Feature Components
import UserManagementView from '@/presentation/features/admin/components/UserManagementView'
import CreateUserModal from '@/presentation/features/admin/components/CreateUserModal'

import JdManagementView from '@/presentation/features/hiring-manager/components/JdManagementView'
import CreateJdModal from '@/presentation/features/hiring-manager/components/CreateJdModal'

import InterviewListView from '@/presentation/features/interviewer/components/InterviewListView'
import HrPipelineOverview from '@/presentation/features/hr/components/HrPipelineOverview'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  // Identify logged in role
  const rawRoleStr = (
    typeof user?.role === 'string' ? user.role : user?.role?.name || ''
  ).toLowerCase()

  const detectedRole: UserRole = useMemo(() => {
    if (rawRoleStr.includes('admin')) return 'admin'
    if (rawRoleStr.includes('interviewer') || rawRoleStr.includes('tech'))
      return 'technical_interviewer'
    if (rawRoleStr.includes('hr_manager') || rawRoleStr.includes('hrm'))
      return 'hr_manager'
    if (rawRoleStr.includes('hr') || rawRoleStr.includes('recruiter'))
      return 'hr'
    if (rawRoleStr.includes('hiring') || rawRoleStr.includes('hm'))
      return 'hiring_manager'
    // Default to hiring_manager if not specified for easy testing
    return 'hiring_manager'
  }, [rawRoleStr])

  // Allow switching preview role directly for rapid testing of all 5 actor workflows
  const [activeRole, setActiveRole] = useState<UserRole>(detectedRole)

  // Modals state
  const [isCreateUserModalOpen, setIsCreateUserModalOpen] = useState(false)
  const [isCreateJdModalOpen, setIsCreateJdModalOpen] = useState(false)
  const [jdRefreshKey, setJdRefreshKey] = useState(0)

  // Current Role Configuration
  const roleConfig = ROLE_CONFIGS[activeRole] || ROLE_CONFIGS.hiring_manager

  // Handle Hero banner primary action button
  const handlePrimaryAction = () => {
    switch (roleConfig.primaryAction.actionType) {
      case 'create_jd':
        setIsCreateJdModalOpen(true)
        break
      case 'create_user':
        setIsCreateUserModalOpen(true)
        break
      case 'upload_cv':
        navigate({ to: '/cv-hub' })
        break
      case 'view_scorecards': {
        const tableEl = document.getElementById('interviews-section')
        if (tableEl) {
          tableEl.scrollIntoView({ behavior: 'smooth' })
        }
        break
      }
      default:
        break
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 font-sans space-y-6">
      {/* Actor Switcher Toolbar (Testing & Navigation Bar) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-stone-200/90 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-stone-500 uppercase tracking-wider pl-1">
            Giao diện Actor:
          </span>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveRole('hiring_manager')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeRole === 'hiring_manager'
                  ? 'bg-amber-500 text-stone-950 shadow-sm'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Hiring Manager
            </button>
            <button
              type="button"
              onClick={() => setActiveRole('admin')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeRole === 'admin'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => setActiveRole('technical_interviewer')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeRole === 'technical_interviewer'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Interviewer
            </button>
            <button
              type="button"
              onClick={() => setActiveRole('hr')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeRole === 'hr'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              HR Recruiter
            </button>
            <button
              type="button"
              onClick={() => setActiveRole('hr_manager')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeRole === 'hr_manager'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              HR Manager
            </button>
          </div>
        </div>

        <div className="text-right text-[11px] text-stone-400 font-mono pr-1">
          ATS Architecture • Unified Design
        </div>
      </div>

      {/* Block 1: Unified Hero Banner */}
      <DashboardHero
        config={roleConfig}
        userName={user?.fullname || user?.username || 'Thành viên'}
        onPrimaryAction={handlePrimaryAction}
      />

      {/* Block 2: 4 Tailored KPI Stat Cards */}
      <DashboardMetrics metrics={roleConfig.defaultMetrics} />

      {/* Block 3: Action Items Widget */}
      <ActionItemsWidget
        items={roleConfig.actionItems}
        onItemAction={(item) => {
          if (item.id === 'adm-1') setIsCreateUserModalOpen(true)
          else if (item.id === 'hm-2') setIsCreateJdModalOpen(true)
        }}
      />

      {/* Block 4: Actor Specific Primary Workspace View */}
      <div id="interviews-section" className="space-y-4">
        <div className="flex items-center justify-between border-b border-stone-200/80 pb-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-stone-900">
              {activeRole === 'admin' && 'Quản trị nhân sự & Phân quyền'}
              {activeRole === 'hiring_manager' &&
                'Danh sách Yêu cầu Tuyển dụng & JD'}
              {activeRole === 'technical_interviewer' &&
                'Danh sách phỏng vấn kỹ thuật được phân công'}
              {(activeRole === 'hr' || activeRole === 'hr_manager') &&
                'Quy trình Pipeline Ứng viên'}
            </h3>
            <p className="text-xs text-stone-500">
              Không gian nghiệp vụ chính tương ứng với vai trò của bạn
            </p>
          </div>
        </div>

        {activeRole === 'admin' && (
          <UserManagementView
            onOpenCreateModal={() => setIsCreateUserModalOpen(true)}
          />
        )}

        {activeRole === 'hiring_manager' && (
          <JdManagementView
            key={jdRefreshKey}
            onOpenCreateModal={() => setIsCreateJdModalOpen(true)}
          />
        )}

        {activeRole === 'technical_interviewer' && <InterviewListView />}

        {(activeRole === 'hr' || activeRole === 'hr_manager') && (
          <HrPipelineOverview />
        )}
      </div>

      {/* Modals for Quick Actions */}
      <CreateUserModal
        isOpen={isCreateUserModalOpen}
        onClose={() => setIsCreateUserModalOpen(false)}
      />

      <CreateJdModal
        isOpen={isCreateJdModalOpen}
        onClose={() => setIsCreateJdModalOpen(false)}
        onSuccess={() => setJdRefreshKey((k) => k + 1)}
      />
    </main>
  )
}
