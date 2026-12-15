import { Link } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import JobDescriptionsPage from '@/presentation/features/job-descriptions'
import EmailTemplateManagementPage from '@/presentation/features/email-templates/EmailTemplateManagementPage'
import RecruitmentSessionsPage from '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'
import InterviewSchedulePage from '@/presentation/features/interviews/InterviewSchedulePage'
import OfferManagementPage from '@/presentation/features/offers/OfferManagementPage'
import CvArchivePage from '@/presentation/features/archive/CvArchivePage'
import HrDashboard from './components/HrDashboard'
import HiringManagerDashboard from './components/HiringManagerDashboard'
import AdminDashboard from '@/presentation/features/admin/components/AdminDashboard'
import AdminPage from '@/presentation/features/admin'
import { InterviewerDashboard } from './components/InterviewerDashboard'
import { InterviewerAvailabilityView } from '@/presentation/features/interviews/components/InterviewerAvailabilityView'
import { getRolePermissions } from '@/shared/permissions'
import {
  workspaceSections,
  sectionDisabledReason,
  type WorkspaceSection,
} from './config'

const HrManagerDashboard = lazy(() => import('./components/HrManagerDashboard'))
const HrKpiReportPage = lazy(() => import('../reports/HrKpiReportPage'))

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
  if (section === 'requests') return <JobDescriptionsPage />
  if (section === 'positions') return <RecruitmentSessionsPage />
  if (section === 'talent') return <CvArchivePage />
  if (section === 'interviews') return <InterviewSchedulePage />
  if (section === 'offers') return <OfferManagementPage />
  if (section === 'availability') {
    return (
      <div className="rs-page">
        <InterviewerAvailabilityView />
      </div>
    )
  }
  if (section === 'email_templates') return <EmailTemplateManagementPage />
  if (section === 'reports' && isHrManager) {
    return (
      <Suspense fallback={<p className="ws-page" role="status">Đang tải báo cáo…</p>}>
        <HrKpiReportPage />
      </Suspense>
    )
  }
  if (section === 'admin' && isAdmin) return <AdminPage />

  if (isHrManager) {
    return (
      <Suspense
        fallback={
          <p className="ws-page" role="status">
            Đang tải tổng quan tuyển dụng…
          </p>
        }
      >
        <HrManagerDashboard />
      </Suspense>
    )
  }

  if (isAdmin) {
    return <AdminDashboard />
  }

  if (isHiringManager) {
    return <HiringManagerDashboard />
  }

  if (isHr) {
    return <HrDashboard />
  }

  if (isInterviewer) {
    return <InterviewerDashboard />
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
