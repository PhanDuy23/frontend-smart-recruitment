import { useState, type ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import ChangePasswordModal from '@/presentation/features/dashboard/components/ChangePasswordModal'
import {
  workspaceSections,
  sectionDisabledReason,
  isSectionVisibleForRole,
  type WorkspaceSection,
} from './config'
import WorkspaceIcon from './WorkspaceIcon'
import './workspace.css'

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { user, clearAuth } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)

  const roleName = (
    typeof user?.role === 'string' ? user.role : user?.role?.name || ''
  ).toLowerCase()
  const isAdmin = roleName === 'admin'
  const visibleSections = workspaceSections.filter((item) =>
    isSectionVisibleForRole(item.id, user?.role),
  )

  const searchSection =
    location.search && typeof location.search === 'object'
      ? (location.search as { section?: string }).section
      : undefined

  const section =
    location.pathname === '/cv-hub'
      ? 'cv'
      : location.pathname === '/job-descriptions'
        ? 'requests'
        : location.pathname === '/recruitment-sessions'
          ? 'positions'
          : location.pathname.startsWith('/admin')
            ? 'admin'
            : searchSection || 'overview'

  const title =
    location.pathname === '/job-descriptions'
      ? 'Yêu cầu & JD'
      : location.pathname === '/recruitment-sessions'
        ? 'Vị trí & Phiên tuyển dụng'
        : location.pathname.startsWith('/admin')
          ? 'Quản trị hệ thống'
          : workspaceSections.find((s) => s.id === section)?.label ||
            'Tổng quan'

  const name =
    user?.fullname || user?.firstName || user?.username || 'Thành viên'

  const renderNavItem = (item: { id: WorkspaceSection; label: string }) => {
    const active = section === item.id
    const content = (
      <>
        <WorkspaceIcon name={item.id} />
        <span>{item.label}</span>
      </>
    )
    const props = {
      onClick: () => setMobileOpen(false),
      className: `ws-nav-item ${active ? 'active' : ''}`,
      'aria-current': active ? ('page' as const) : undefined,
    }
    if (item.id === 'cv')
      return (
        <Link key={item.id} {...props} to="/cv-hub">
          {content}
        </Link>
      )
    if (item.id === 'requests')
      return (
        <Link key={item.id} {...props} to="/job-descriptions">
          {content}
        </Link>
      )
    if (item.id === 'positions')
      return (
        <Link key={item.id} {...props} to="/recruitment-sessions">
          {content}
        </Link>
      )
    if (item.id === 'admin')
      return (
        <Link key={item.id} {...props} to="/admin">
          {content}
        </Link>
      )
    return (
      <Link
        key={item.id}
        {...props}
        to="/dashboard"
        search={{ section: item.id }}
      >
        {content}
      </Link>
    )
  }

  return (
    <div className="recruit-workspace">
      {mobileOpen && (
        <button
          className="ws-backdrop"
          aria-label="Đóng menu"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        id="workspace-sidebar"
        className={`ws-sidebar ${mobileOpen ? 'is-open' : ''}`}
      >
        <Link to="/dashboard" className="ws-brand">
          <span className="ws-brand-icon">
            s<span>r</span>
          </span>
          <div>
            SmartRecruit<small>Quản lý tuyển dụng</small>
          </div>
        </Link>
        <p className="ws-sidebar-label">Không gian làm việc</p>
        <nav aria-label="Điều hướng tuyển dụng">
          {visibleSections
            .filter((item) => !sectionDisabledReason(item.id, roleName))
            .map((item) => renderNavItem(item))}
          {visibleSections.some((item) =>
            sectionDisabledReason(item.id, roleName),
          ) && (
            <details className="ws-other-nav">
              <summary>
                Chức năng khác <span aria-hidden="true">⌄</span>
              </summary>
              {visibleSections
                .filter((item) => sectionDisabledReason(item.id, roleName))
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="ws-nav-item ws-nav-disabled"
                    disabled
                    title={
                      sectionDisabledReason(item.id, roleName) || undefined
                    }
                  >
                    <WorkspaceIcon name={item.id} />
                    <span>{item.label}</span>
                  </button>
                ))}
              <p>Các mục chưa khả dụng với tài khoản này.</p>
            </details>
          )}
        </nav>
        {!isAdmin && (
          <div className="ws-sidebar-bottom">
            <button className="ws-upload" onClick={() => setUploadOpen(true)}>
              ＋ Tải CV lên
            </button>
          </div>
        )}
      </aside>
      <div className="ws-body">
        <header className="ws-topbar">
          <div className="ws-breadcrumb">
            <button
              className="ws-menu-toggle"
              aria-label="Mở menu"
              aria-controls="workspace-sidebar"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              ☰
            </button>
            <span>Tuyển dụng</span>
            <span>/</span>
            <strong>{title}</strong>
          </div>
          <div className="ws-account-wrap">
            <button
              className="ws-account"
              aria-expanded={accountOpen}
              onClick={() => setAccountOpen(!accountOpen)}
            >
              <span className="ws-avatar">
                {name.slice(0, 1).toUpperCase()}
              </span>
              <span>{name}</span>
              <span>⌄</span>
            </button>
            {accountOpen && (
              <div className="ws-account-menu">
                <button
                  onClick={() => {
                    setPasswordOpen(true)
                    setAccountOpen(false)
                  }}
                >
                  Đổi mật khẩu
                </button>
                <button
                  onClick={() => {
                    clearAuth()
                    window.location.assign('/auth/login')
                  }}
                >
                  Đăng xuất
                </button>
              </div>
            )}
          </div>
        </header>
        <div className="ws-content">{children}</div>
      </div>
      <UploadCvModal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} />
      <ChangePasswordModal
        isOpen={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
    </div>
  )
}
