// Bộ điều phối hiển thị lazy-load từng màn chức năng theo query param section.
import { Link } from '@tanstack/react-router'
import { lazy, Suspense, type ReactNode } from 'react'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { getRolePermissions } from '@/shared/permissions'
import {
  workspaceSections,
  sectionDisabledReason,
  type WorkspaceSection,
} from './config'

const JobDescriptionsPage = lazy(
  () => import('@/presentation/features/job-descriptions'),
)
const EmailTemplateManagementPage = lazy(
  () =>
    import(
      '@/presentation/features/email-templates/EmailTemplateManagementPage'
    ),
)
const RecruitmentSessionsPage = lazy(
  () =>
    import(
      '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'
    ),
)
const InterviewSchedulePage = lazy(
  () => import('@/presentation/features/interviews/InterviewSchedulePage'),
)
const OfferManagementPage = lazy(
  () => import('@/presentation/features/offers/OfferManagementPage'),
)
const CvArchivePage = lazy(
  () => import('@/presentation/features/archive/CvArchivePage'),
)
const HrDashboard = lazy(() => import('./components/HrDashboard'))
const HiringManagerDashboard = lazy(
  () => import('./components/HiringManagerDashboard'),
)
const AdminDashboard = lazy(
  () => import('@/presentation/features/admin/components/AdminDashboard'),
)
const AdminPage = lazy(() => import('@/presentation/features/admin'))
const InterviewerDashboard = lazy(() =>
  import('./components/InterviewerDashboard').then((m) => ({
    default: m.InterviewerDashboard,
  })),
)
const InterviewerAvailabilityView = lazy(() =>
  import(
    '@/presentation/features/interviews/components/InterviewerAvailabilityView'
  ).then((m) => ({ default: m.InterviewerAvailabilityView })),
)
const HrManagerDashboard = lazy(() => import('./components/HrManagerDashboard'))
const HrKpiReportPage = lazy(() => import('../reports/HrKpiReportPage'))

const renderLazy = (node: ReactNode, label = 'Đang tải…') => (
  <Suspense
    fallback={
      <p className="ws-page" role="status">
        {label}
      </p>
    }
  >
    {node}
  </Suspense>
)

export default function DashboardPage({
  section,
}: {
  section: WorkspaceSection
}) {
  const { user } = useAuth()
  const role = user?.role?.name
  const { isHrManager, isAdmin, isHiringManager, isHr, isInterviewer } =
    getRolePermissions(user?.role)

  const disabled = sectionDisabledReason(section, role)
  if (disabled)
    return (
      <main className="ws-page">
        <div className="ws-page-heading">
          <div>
            <h1>{workspaceSections.find((s) => s.id === section)?.label}</h1>
          </div>
        </div>
        <section className="ws-panel ws-empty">
          <h2>{disabled}</h2>
          <Link
            to="/dashboard"
            search={{ section: 'overview' }}
            className="ws-button secondary"
          >
            Về tổng quan
          </Link>
        </section>
      </main>
    )
  if (section === 'requests')
    return renderLazy(<JobDescriptionsPage />, 'Đang tải mô tả công việc…')
  if (section === 'positions')
    return renderLazy(<RecruitmentSessionsPage />, 'Đang tải phiên tuyển dụng…')
  if (section === 'talent')
    return renderLazy(<CvArchivePage />, 'Đang tải kho hồ sơ…')
  if (section === 'interviews')
    return renderLazy(<InterviewSchedulePage />, 'Đang tải lịch phỏng vấn…')
  if (section === 'offers')
    return renderLazy(<OfferManagementPage />, 'Đang tải quản lý offer…')
  if (section === 'availability') {
    return renderLazy(
      <div className="rs-page">
        <InterviewerAvailabilityView />
      </div>,
      'Đang tải lịch rảnh…',
    )
  }
  if (section === 'email_templates')
    return renderLazy(<EmailTemplateManagementPage />, 'Đang tải mẫu email…')
  if (section === 'reports' && isHrManager) {
    return renderLazy(<HrKpiReportPage />, 'Đang tải báo cáo…')
  }
  if (section === 'admin' && isAdmin)
    return renderLazy(<AdminPage />, 'Đang tải quản trị…')

  if (isHrManager) {
    return renderLazy(<HrManagerDashboard />, 'Đang tải tổng quan tuyển dụng…')
  }

  if (isAdmin) {
    return renderLazy(<AdminDashboard />, 'Đang tải tổng quan quản trị…')
  }

  if (isHiringManager) {
    return renderLazy(<HiringManagerDashboard />, 'Đang tải tổng quan…')
  }

  if (isHr) {
    return renderLazy(<HrDashboard />, 'Đang tải tổng quan…')
  }

  if (isInterviewer) {
    return renderLazy(<InterviewerDashboard />, 'Đang tải tổng quan…')
  }

  return (
    <main className="ws-page">
      <div className="ws-page-heading">
        <div>
          <h1>Tổng quan tuyển dụng</h1>
        </div>
        <div className="ws-heading-actions">
          <Link to="/recruitment-sessions" className="ws-button secondary">
            Phiên tuyển dụng ↗
          </Link>
        </div>
      </div>
      <section className="ws-panel ws-home-functions">
        <div className="ws-panel-heading">
          <div>
            <h2>Chức năng hệ thống</h2>
          </div>
        </div>
        <div className="ws-shortcuts">
          {workspaceSections
            .filter((item) => item.id !== 'overview')
            .map((item) => {
              const reason = sectionDisabledReason(item.id, role)
              const content = (
                <>
                  <span>{item.icon}</span>
                  <strong>{item.label}</strong>
                  <span>{reason ? '⌑' : '↗'}</span>
                </>
              )
              return reason ? (
                <button
                  key={item.id}
                  type="button"
                  disabled
                  className="ws-shortcut-disabled"
                  title={reason}
                >
                  {content}
                </button>
              ) : item.id === 'positions' ? (
                <Link key={item.id} to="/recruitment-sessions">
                  {content}
                </Link>
              ) : (
                <Link
                  key={item.id}
                  to="/dashboard"
                  search={{ section: item.id }}
                >
                  {content}
                </Link>
              )
            })}
        </div>
      </section>
    </main>
  )
}
