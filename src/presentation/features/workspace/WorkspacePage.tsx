import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import JdWorkspacePage from '@/presentation/features/hiring-manager'
import GmailIntakePage from '@/presentation/features/email-cv/GmailIntakePage'
import EmailTemplateManagementPage from '@/presentation/features/email-templates/EmailTemplateManagementPage'
import RecruitmentSessionsPage from '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'
import InterviewSchedulePage from '@/presentation/features/interviews/InterviewSchedulePage'
import OfferManagementPage from '@/presentation/features/offers/OfferManagementPage'
import CreateJdModal from '@/presentation/features/hiring-manager/jd/CreateJdModal'
import HrManagerDashboard from './components/HrManagerDashboard'
import HrDashboard from './components/HrDashboard'
import HiringManagerDashboard from './components/HiringManagerDashboard'
import AdminDashboard from '@/presentation/features/admin/components/AdminDashboard'
import AdminPage from '@/presentation/features/admin'
import { InterviewerDashboard } from './components/InterviewerDashboard'
import { InterviewerAvailabilityView } from '@/presentation/features/interviews/components/InterviewerAvailabilityView'
import { Roles } from '@/shared/enums/Roles'
import {
  workspaceSections,
  sectionDisabledReason,
  type WorkspaceSection,
} from './config'

export default function WorkspacePage({
  section,
}: {
  section: WorkspaceSection
}) {
  const { user } = useAuth()
  const [createOpen, setCreateOpen] = useState(false)
  const role = user?.role?.name
  const roleName = (
    typeof user?.role === 'string' ? user.role : user?.role?.name || ''
  ).toLowerCase()
  const isHrManager =
    roleName === 'hr_manager' ||
    roleName === 'hr manager' ||
    roleName.includes('hr_manager') ||
    roleName.includes('trưởng phòng hr')
  const isAdmin =
    roleName === 'admin' ||
    user?.role?.id === Roles.ADMIN ||
    roleName.includes('admin') ||
    roleName.includes('quản trị')
  const isHiringManager =
    roleName === 'hiring_manager' ||
    roleName === 'hiring manager' ||
    roleName.includes('hiring_manager') ||
    roleName.includes('quản lý tuyển dụng')
  const isHr =
    roleName === 'hr' ||
    roleName === 'recruiter' ||
    roleName.includes('chuyên viên hr') ||
    roleName.includes('chuyên viên tuyển dụng') ||
    roleName.includes('recruiter')
  const isInterviewer =
    roleName === 'technical_interviewer' ||
    roleName === 'interviewer' ||
    roleName.includes('interviewer') ||
    roleName.includes('phỏng vấn')

  const disabled = sectionDisabledReason(section, role)
  if (disabled)
    return (
      <main className="ws-page">
        <div className="ws-page-heading">
          <div>
            <p className="ws-eyebrow">SMART RECRUITMENT / WORKSPACE</p>
            <h1>{workspaceSections.find((s) => s.id === section)?.label}</h1>
          </div>
        </div>
        <section className="ws-panel ws-empty">
          <h2>{disabled}</h2>
          <p>Chọn một chức năng đang hoạt động trên thanh điều hướng.</p>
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
  if (section === 'requests') return <JdWorkspacePage />
  if (section === 'positions') return <RecruitmentSessionsPage />
  if (section === 'interviews') return <InterviewSchedulePage />
  if (section === 'offers') return <OfferManagementPage />
  if (section === 'availability') {
    return (
      <div className="rs-page">
        <InterviewerAvailabilityView />
      </div>
    )
  }
  if (section === 'email') return <GmailIntakePage />
  if (section === 'email_templates') return <EmailTemplateManagementPage />
  if (section === 'admin' && isAdmin) return <AdminPage />

  if (isHrManager) {
    return <HrManagerDashboard />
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
          <p className="ws-eyebrow">SMART RECRUITMENT / WORKSPACE</p>
          <h1>Tổng quan tuyển dụng</h1>
          <p>
            Chào {user?.firstName || 'bạn'}, tiếp tục công việc tuyển dụng của
            bạn.
          </p>
        </div>
        <div className="ws-heading-actions">
          <Link to="/cv-hub" className="ws-button secondary">
            Mở CV Hub ↗
          </Link>
          {role === 'hiring_manager' && (
            <button className="ws-button" onClick={() => setCreateOpen(true)}>
              ＋ Tạo JD mới
            </button>
          )}
        </div>
      </div>
      <section className="ws-welcome">
        <div>
          <span className="ws-pill">TUYỂN ĐÚNG NGƯỜI · KẾT NỐI ĐÚNG LÚC</span>
          <h2>
            Một không gian.
            <br />
            Trọn hành trình tuyển dụng.
          </h2>
          <p>
            Tạo JD, tiếp nhận và quản lý CV trong cùng một không gian làm việc.
          </p>
          <Link to="/cv-hub" className="ws-button">
            Khám phá kho CV ↗
          </Link>
        </div>
        <div className="ws-flow-art" aria-hidden="true">
          <div className="ws-orbit">✦</div>
          <div className="ws-art-card">
            <span>01 / NHU CẦU</span>
            <strong>Đúng vị trí</strong>
            <i>JD & tiêu chí chuyên môn</i>
          </div>
          <div className="ws-art-card">
            <span>02 / TIẾP NHẬN</span>
            <strong>Kết nối ứng viên</strong>
            <i>Gmail & upload CV</i>
          </div>
          <div className="ws-art-card">
            <span>03 / HỒ SƠ</span>
            <strong>Thông tin tập trung</strong>
            <i>Kho CV & trích xuất</i>
          </div>
        </div>
      </section>
      <section className="ws-panel ws-home-functions">
        <div className="ws-panel-heading">
          <div>
            <h2>Chức năng hệ thống</h2>
            <p>
              Các mục làm mờ chưa triển khai hoặc chưa hỗ trợ vai trò của bạn.
            </p>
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
              ) : item.id === 'cv' ? (
                <Link key={item.id} to="/cv-hub">
                  {content}
                </Link>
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
      <footer className="ws-page-footer">
        <span>SmartRecruit — Kết nối con người, mở lối cơ hội.</span>
        <span>Recruitment workspace</span>
      </footer>
      <CreateJdModal isOpen={createOpen} onClose={() => setCreateOpen(false)} />
    </main>
  )
}
