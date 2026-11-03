import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import JdWorkspacePage from '@/presentation/features/hiring-manager'
import GmailIntakePage from '@/presentation/features/email-cv/GmailIntakePage'
import RecruitmentSessionsPage from '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'
import CreateJdModal from '@/presentation/features/hiring-manager/components/CreateJdModal'
import {
  workspaceSections,
  sectionDisabledReason,
  isSectionVisibleForRole,
  type WorkspaceSection,
} from './config'

const descriptions: Partial<Record<WorkspaceSection, string>> = {
  requests: 'Soạn nội dung, bổ sung thông tin và theo dõi JD.',
  positions: 'Theo dõi các phiên tuyển dụng và hồ sơ trong từng phiên.',
  cv: 'Tìm kiếm, xem và quản lý hồ sơ ứng viên.',
  email: 'Nhận CV từ Gmail, kiểm tra và gắn phiên tuyển dụng.',
  admin: 'Quản lý tài khoản và vai trò trong hệ thống.',
}

export default function WorkspacePage({
  section,
}: {
  section: WorkspaceSection
}) {
  const { user } = useAuth()
  const [createOpen, setCreateOpen] = useState(false)
  const role = (
    typeof user?.role === 'string' ? user.role : user?.role?.name || ''
  ).toLowerCase()
  const disabled = sectionDisabledReason(section, role)
  if (disabled)
    return (
      <main className="ws-page">
        <div className="ws-page-heading">
          <h1>
            {workspaceSections.find((item) => item.id === section)?.label}
          </h1>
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
  if (section === 'email') return <GmailIntakePage />

  const shortcuts = workspaceSections.filter(
    (item) =>
      descriptions[item.id] &&
      isSectionVisibleForRole(item.id, user?.role) &&
      !sectionDisabledReason(item.id, role),
  )

  return (
    <main className="ws-page">
      <div className="ws-page-heading">
        <div>
          <h1>Tổng quan</h1>
          <p>Chọn phân hệ để tiếp tục công việc.</p>
        </div>
        {role === 'hiring_manager' && (
          <button className="ws-button" onClick={() => setCreateOpen(true)}>
            Tạo JD mới
          </button>
        )}
      </div>
      <section
        className="ws-start-section"
        aria-labelledby="workspace-start-title"
      >
        <h2 id="workspace-start-title">Truy cập nhanh</h2>
        <div className="ws-start-grid">
          {shortcuts.map((item) => {
            const content = (
              <>
                <div>
                  <strong>{item.label}</strong>
                  <p>{descriptions[item.id]}</p>
                </div>
                <span aria-hidden="true">→</span>
              </>
            )
            return item.id === 'requests' ? (
              <Link
                key={item.id}
                to="/job-descriptions"
                className="ws-start-link"
              >
                {content}
              </Link>
            ) : item.id === 'positions' ? (
              <Link
                key={item.id}
                to="/recruitment-sessions"
                className="ws-start-link"
              >
                {content}
              </Link>
            ) : item.id === 'cv' ? (
              <Link key={item.id} to="/cv-hub" className="ws-start-link">
                {content}
              </Link>
            ) : item.id === 'admin' ? (
              <Link key={item.id} to="/admin" className="ws-start-link">
                {content}
              </Link>
            ) : (
              <Link
                key={item.id}
                to="/dashboard"
                search={{ section: item.id }}
                className="ws-start-link"
              >
                {content}
              </Link>
            )
          })}
        </div>
      </section>
      <CreateJdModal isOpen={createOpen} onClose={() => setCreateOpen(false)} />
    </main>
  )
}
