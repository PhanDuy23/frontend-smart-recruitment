// Layout khung chính gồm sidebar, thanh điều hướng và vùng nội dung.
import { useState, useRef, useEffect, type ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { useTheme } from '@/presentation/provider/theme/ThemeProvider'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import ChangePasswordModal from '@/presentation/features/auth/components/ChangePasswordModal'
import { NotificationBell } from '@/presentation/features/notifications/components/NotificationBell'
import { getRolePermissions } from '@/shared/permissions'
import {
  workspaceSections,
  isSectionVisibleForRole,
} from './config'
import './dashboard.css'

/* ==================== SVG Icons ==================== */

import { BrandLogo } from '@/presentation/components/BrandLogo'

function GridIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  )
}

function ChecklistIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  )
}

function BriefcaseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  )
}

function MailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  )
}

function SettingsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

function CalendarIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

function OfferIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <polyline points="16 11 18 13 22 9" />
    </svg>
  )
}


function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}

function KeyIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3" />
    </svg>
  )
}

function LogoutIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
}

function PinSidebarIcon({ pinned }: { pinned: boolean }) {
  return pinned ? (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m11 17-5-5 5-5" />
      <path d="m18 17-5-5 5-5" />
    </svg>
  ) : (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <path d="m14 9 3 3-3 3" />
    </svg>
  )
}

function UploadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  )
}

function ArchiveSidebarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="4" rx="1" />
      <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </svg>
  )
}

function MenuIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </svg>
  )
}

function renderSectionIcon(id: string) {
  switch (id) {
    case 'overview':
      return <GridIcon />
    case 'requests':
      return <ChecklistIcon />
    case 'positions':
      return <BriefcaseIcon />
    case 'talent':
      return <ArchiveSidebarIcon />
    case 'interviews':
      return <CalendarIcon />
    case 'offers':
      return <OfferIcon />
    case 'email_templates':
      return <MailIcon />
    case 'admin':
      return <SettingsIcon />
    default:
      return <GridIcon />
  }
}

function getRoleLabel(role?: string | { name?: string } | null): string {
  const name = (typeof role === 'string' ? role : role?.name || '').toLowerCase()
  switch (name) {
    case 'admin':
      return 'Quản trị viên'
    case 'hr_manager':
      return 'HR Manager'
    case 'hiring_manager':
      return 'Hiring Manager'
    case 'hr':
      return 'Chuyên viên HR'
    case 'technical_interviewer':
    case 'interviewer':
      return 'Phỏng vấn viên'
    default:
      return name ? name.toUpperCase() : 'Thành viên'
  }
}

/* ==================== Main Component ==================== */

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, clearAuth } = useAuth()
  const { theme, setTheme } = useTheme()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [pinnedExpanded, setPinnedExpanded] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ws_sidebar_pinned') === 'true'
    } catch {
      return false
    }
  })
  const [isHovered, setIsHovered] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const togglePinnedSidebar = () => {
    setPinnedExpanded((prev) => {
      const next = !prev
      try {
        localStorage.setItem('ws_sidebar_pinned', String(next))
      } catch {
        // ignore storage errors
      }
      if (!next) {
        if (hoverTimeoutRef.current) {
          clearTimeout(hoverTimeoutRef.current)
          hoverTimeoutRef.current = null
        }
        setIsHovered(false)
      }
      return next
    })
  }

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current)
      hoverTimeoutRef.current = null
    }
    setIsHovered(true)
  }

  const handleMouseLeave = () => {
    if (pinnedExpanded || notificationOpen) return
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false)
    }, 150)
  }

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current)
      }
    }
  }, [])

  // Stay expanded when pinned, hovered, notification popover is open, or on mobile drawer
  const collapsed = !mobileOpen && !pinnedExpanded && !isHovered && !notificationOpen

  const perms = getRolePermissions(user?.role)
  const visibleSections = workspaceSections.filter((item) =>
    isSectionVisibleForRole(item.id, user?.role),
  )

  const searchSection =
    location.search && typeof location.search === 'object'
      ? (location.search as { section?: string }).section
      : undefined

  const section =
    location.pathname === '/job-descriptions'
      ? 'requests'
      : location.pathname === '/recruitment-sessions' ||
          location.pathname.startsWith('/recruitment-sessions/')
        ? 'positions'
        : location.pathname === '/offers'
          ? 'offers'
          : location.pathname.startsWith('/admin')
            ? 'admin'
            : searchSection || 'overview'

  const name =
    user?.fullname || user?.firstName || user?.username || 'Thành viên'
  const displayRole = getRoleLabel(user?.role)

  const handleLogout = () => {
    clearAuth()
    window.location.assign('/auth/login')
  }

  return (
    <div className={`recruit-workspace ${collapsed ? 'is-collapsed' : ''}`}>
      {/* Mobile drawer backdrop */}
      {mobileOpen && (
        <button
          className="ws-backdrop"
          aria-label="Đóng menu"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Floating mobile toggle button */}
      <button
        type="button"
        className="ws-mobile-toggle"
        aria-label="Mở menu"
        onClick={() => setMobileOpen(true)}
      >
        <MenuIcon />
      </button>

      {/* Sidebar matching the design */}
      <aside
        className={`ws-sidebar ${mobileOpen ? 'is-open' : ''} ${collapsed ? 'is-collapsed' : ''}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/* Brand header */}
        <div className="ws-brand-container">
          <Link to="/dashboard" className="ws-brand" onClick={() => setMobileOpen(false)}>
            <div className="ws-brand-mark">
              <BrandLogo color="#14B8A6" />
            </div>
            {!collapsed && <span className="ws-brand-title">SmartRecruitment</span>}
          </Link>
          {!collapsed && (
            <button
              type="button"
              className={`ws-collapse-btn ${pinnedExpanded ? 'is-pinned' : ''}`}
              onClick={togglePinnedSidebar}
              title={
                pinnedExpanded ? 'Thu gọn thanh bên' : 'Ghim thanh bên'
              }
              aria-label={
                pinnedExpanded ? 'Thu gọn thanh bên' : 'Ghim thanh bên'
              }
              aria-pressed={pinnedExpanded}
            >
              <PinSidebarIcon pinned={pinnedExpanded} />
            </button>
          )}
        </div>

        {/* Top Notification Bell */}
        <div className="ws-sidebar-top-notification">
          <NotificationBell
            collapsed={collapsed}
            onOpenChange={(open) => {
              setNotificationOpen(open)
              if (!open && !pinnedExpanded) {
                setIsHovered(false)
              }
            }}
          />
        </div>

        {/* Upload CV action button (HR / HR Manager only) */}
        {perms.canUploadCv && (
          <div className="ws-sidebar-top-action">
            <button
              type="button"
              className="ws-upload"
              onClick={() => setUploadOpen(true)}
              title="Tải lên CV ứng viên"
            >
              <UploadIcon />
              {!collapsed && <span>Tải CV lên</span>}
            </button>
          </div>
        )}

        {/* Navigation list */}
        <nav className="ws-nav" aria-label="Điều hướng tuyển dụng">
          {(() => {
            let lastGroup = ''
            return visibleSections.map((item) => {
              const showGroup = !collapsed && item.group && item.group !== lastGroup
              if (item.group) lastGroup = item.group

              const isActive =
                item.id === 'requests'
                  ? location.pathname === '/job-descriptions'
                  : item.id === 'positions'
                    ? section === 'positions' ||
                      location.pathname === '/recruitment-sessions' ||
                      location.pathname.startsWith('/recruitment-sessions/')
                    : item.id === 'offers'
                      ? section === 'offers' || location.pathname === '/offers'
                      : item.id === 'admin'
                        ? location.pathname.startsWith('/admin')
                        : section === item.id && location.pathname === '/dashboard'

              const linkTarget =
                item.id === 'requests'
                  ? '/job-descriptions'
                  : item.id === 'positions'
                    ? '/recruitment-sessions'
                    : item.id === 'offers'
                      ? '/offers'
                      : item.id === 'admin'
                        ? '/admin'
                        : '/dashboard'

              const linkSearch =
                item.id !== 'requests' &&
                item.id !== 'positions' &&
                item.id !== 'offers' &&
                item.id !== 'admin'
                  ? { section: item.id }
                  : undefined

              const itemLabel =
                item.id === 'interviews' && perms.isHiringManager
                  ? 'Phỏng vấn'
                  : item.label

              return (
                <div key={item.id} className="ws-nav-block">
                  {showGroup && <p className="ws-nav-group">{item.group}</p>}
                  <Link
                    to={linkTarget}
                    search={linkSearch}
                    onClick={() => setMobileOpen(false)}
                    className={`ws-nav-item ${isActive ? 'active' : ''}`}
                    title={collapsed ? itemLabel : undefined}
                  >
                    <span className="ws-nav-icon">{renderSectionIcon(item.id)}</span>
                    {!collapsed && (
                      <span className="ws-nav-label">{itemLabel}</span>
                    )}
                  </Link>
                </div>
              )
            })
          })()}
        </nav>

        {/* Bottom Area: Light/Dark Mode Switcher + User Card */}
        <div className="ws-sidebar-bottom">
          {/* Theme Switcher Capsule (Light / Dark) */}
          <div className="ws-theme-pill-container" role="radiogroup" aria-label="Giao diện sáng / tối">
            <button
              type="button"
              className={`ws-theme-pill-btn ${theme === 'light' ? 'is-active' : ''}`}
              onClick={() => setTheme('light')}
              role="radio"
              aria-checked={theme === 'light'}
              title="Chế độ sáng"
              aria-label="Chế độ sáng"
            >
              <SunIcon />
            </button>
            <button
              type="button"
              className={`ws-theme-pill-btn ${theme === 'dark' ? 'is-active' : ''}`}
              onClick={() => setTheme('dark')}
              role="radio"
              aria-checked={theme === 'dark'}
              title="Chế độ tối"
              aria-label="Chế độ tối"
            >
              <MoonIcon />
            </button>
          </div>

          {/* Integrated User Profile Card */}
          <div className="ws-user-card" title={`${name} (${displayRole})`}>
            <div className="ws-user-info">
              <div className="ws-avatar">
                {name.slice(0, 1).toUpperCase()}
              </div>
              {!collapsed && (
                <div className="ws-user-details">
                  <div className="ws-user-name">{name}</div>
                  <div className="ws-user-role">{displayRole}</div>
                </div>
              )}
            </div>
            {!collapsed && (
              <div className="ws-user-actions">
                <button
                  type="button"
                  className="ws-action-btn"
                  title="Đổi mật khẩu"
                  onClick={() => setPasswordOpen(true)}
                  aria-label="Đổi mật khẩu"
                >
                  <KeyIcon />
                </button>
                <button
                  type="button"
                  className="ws-action-btn ws-logout-btn"
                  title="Đăng xuất"
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                >
                  <LogoutIcon />
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Body (Top header removed) */}
      <div className="ws-body">
        <main className="ws-content">{children}</main>
      </div>

      {/* Modals */}
      <UploadCvModal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} />
      <ChangePasswordModal
        isOpen={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
    </div>
  )
}
