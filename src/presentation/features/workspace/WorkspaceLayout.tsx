import { useState, type ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import ChangePasswordModal from '@/presentation/features/dashboard/components/ChangePasswordModal'
import { workspaceSections } from './config'
import './workspace.css'

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { user, clearAuth } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)

  const isAdmin =
    user?.role?.id === Roles.ADMIN ||
    user?.role?.name?.toLowerCase() === 'admin' ||
    (typeof user?.role === 'string' && (user.role as string).toLowerCase() === 'admin')

  const searchParams =
    typeof location.search === 'object' && location.search !== null
      ? (location.search as { section?: string })
      : undefined
  const section =
    location.pathname === '/cv-hub'
      ? 'cv'
      : searchParams?.section || 'overview'

  const title =
    location.pathname === '/admin'
      ? 'Quản trị hệ thống'
      : location.pathname === '/job-descriptions'
        ? 'Yêu cầu & JD'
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
          {workspaceSections.map((item) => (
            <div key={item.id}>
              {item.group && <p className="ws-nav-group">{item.group}</p>}
              {item.id === 'cv' ? (
                <Link
                  to="/cv-hub"
                  onClick={() => setMobileOpen(false)}
                  className={`ws-nav-item ${section === 'cv' && location.pathname === '/cv-hub' ? 'active' : ''}`}
                >
                  <span>{item.icon}</span>
                  {item.label}
                  <small>AI</small>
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

          {isAdmin && (
            <div>
              <p className="ws-nav-group">QUẢN TRỊ</p>
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className={`ws-nav-item ${location.pathname.startsWith('/admin') ? 'active' : ''}`}
              >
                <span>⚙</span>
                Quản trị người dùng
                <small>ADMIN</small>
              </Link>
            </div>
          )}
        </nav>
        <div className="ws-sidebar-bottom">
          <button className="ws-upload" onClick={() => setUploadOpen(true)}>
            ＋ Tiếp nhận CV mới
          </button>
          <p>Đồng hành cùng từng quyết định tuyển dụng.</p>
        </div>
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
              {isAdmin ? 'Quản trị viên' : 'Không gian chung'}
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
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setAccountOpen(false)}
                  >
                    Quản trị hệ thống
                  </Link>
                )}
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
