import { useState, type ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import ChangePasswordModal from '@/presentation/features/dashboard/components/ChangePasswordModal'
import {
  workspaceSections,
  sectionDisabledReason,
  isSectionVisibleForRole,
} from './config'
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
          : workspaceSections.find((s) => s.id === section)?.label || 'Tổng quan'

  const name =
    user?.fullname || user?.firstName || user?.username || 'Thành viên'

  return (
    <div className="recruit-workspace">
      {mobileOpen && (
        <button
          className="ws-backdrop"
          aria-label="Đóng menu"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={`ws-sidebar ${mobileOpen ? 'is-open' : ''}`}>
        <Link to="/dashboard" className="ws-brand">
          <span className="ws-brand-icon">
            s<span>r</span>
          </span>
          <div>
            SmartRecruit<small>RECRUITMENT WORKSPACE</small>
          </div>
        </Link>
        <div className="ws-company">
          <span>✦</span>
          <div>
            Không gian tuyển dụng<small>Doanh nghiệp của bạn</small>
          </div>
        </div>
        <nav aria-label="Điều hướng tuyển dụng">
          {visibleSections.map((item) => (
            <div key={item.id}>
              {item.group && <p className="ws-nav-group">{item.group}</p>}
              {sectionDisabledReason(item.id, roleName) ? (
                <button
                  type="button"
                  className="ws-nav-item ws-nav-disabled"
                  disabled
                  title={
                    sectionDisabledReason(item.id, roleName) ||
                    undefined
                  }
                >
                  <span>{item.icon}</span>
                  {item.label}
                  <small>⌑</small>
                </button>
              ) : item.id === 'cv' ? (
                <Link
                  to="/cv-hub"
                  onClick={() => setMobileOpen(false)}
                  className={`ws-nav-item ${section === 'cv' ? 'active' : ''}`}
                >
                  <span>{item.icon}</span>
                  {item.label}
                  <small>AI</small>
                </Link>
              ) : item.id === 'requests' ? (
                <Link
                  to="/job-descriptions"
                  onClick={() => setMobileOpen(false)}
                  className={`ws-nav-item ${location.pathname === '/job-descriptions' ? 'active' : ''}`}
                >
                  <span>{item.icon}</span>
                  {item.label}
                </Link>
              ) : item.id === 'positions' ? (
                <Link
                  to="/recruitment-sessions"
                  onClick={() => setMobileOpen(false)}
                  className={`ws-nav-item ${section === 'positions' ? 'active' : ''}`}
                >
                  <span>{item.icon}</span>
                  {item.label}
                </Link>
              ) : item.id === 'admin' ? (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className={`ws-nav-item ${location.pathname.startsWith('/admin') ? 'active' : ''}`}
                >
                  <span>{item.icon}</span>
                  {item.label}
                </Link>
              ) : (
                <Link
                  to="/dashboard"
                  search={{ section: item.id }}
                  onClick={() => setMobileOpen(false)}
                  className={`ws-nav-item ${section === item.id && location.pathname === '/dashboard' ? 'active' : ''}`}
                >
                  <span>{item.icon}</span>
                  {item.label}
                </Link>
              )}
            </div>
          ))}
        </nav>
        {!isAdmin && (
          <div className="ws-sidebar-bottom">
            <button className="ws-upload" onClick={() => setUploadOpen(true)}>
              ＋ Tiếp nhận CV mới
            </button>
            <p>Đồng hành cùng từng quyết định tuyển dụng.</p>
          </div>
        )}
      </aside>
      <div className="ws-body">
        <header className="ws-topbar">
          <div className="ws-breadcrumb">
            <button
              className="ws-menu-toggle"
              aria-label="Mở menu"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              ☰
            </button>
            <span>Workspace</span>
            <span>/</span>
            <strong>{title}</strong>
          </div>
          <div className="ws-account-wrap">
            <span className="ws-live">
              <i />
              Không gian chung
            </span>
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
