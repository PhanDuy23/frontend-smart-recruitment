import { useState, useMemo } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import ChangePasswordModal from '@/presentation/features/auth/components/ChangePasswordModal'
import { Roles } from '@/shared/enums/Roles'

interface SidebarProps {
  onOpenUploadModal: () => void
}

export default function Sidebar({ onOpenUploadModal }: SidebarProps) {
  const { user } = useAuth()
  const location = useLocation()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false)

  const roleName = (
    typeof user?.role === 'string' ? user.role : user?.role?.name || ''
  ).toLowerCase()
  const isAdmin =
    roleName === 'admin' ||
    user?.role?.id === Roles.ADMIN ||
    roleName.includes('admin') ||
    roleName.includes('quản trị')
  const isInterviewer =
    roleName === 'technical_interviewer' ||
    roleName === 'interviewer' ||
    roleName.includes('interviewer') ||
    roleName.includes('phỏng vấn')

  const navItems = useMemo(() => {
    const items = [
      {
        name: 'Bảng điều khiển',
        path: '/dashboard',
        icon: (
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
            />
          </svg>
        ),
      },
    ]

    if (isAdmin) {
      items.push({
        name: 'Quản trị nhân sự',
        path: '/admin',
        icon: (
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
            />
          </svg>
        ),
      })
      return items
    }

    if (isInterviewer) {
      items.push(
        {
          name: 'Lịch phỏng vấn',
          path: '/dashboard?section=interviews',
          icon: (
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          ),
        },
        {
          name: 'Thiết lập thời gian',
          path: '/dashboard?section=availability',
          icon: (
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          ),
        },
      )
      return items
    }

    // Default for HR, HR Manager, Hiring Manager, etc.
    items.push(
      {
        name: 'CV Hub',
        path: '/cv-hub',
        icon: (
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
            />
          </svg>
        ),
      },
      {
        name: 'Mô tả công việc (JD)',
        path: '/job-descriptions',
        icon: (
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
        ),
      },
      {
        name: 'Lịch phỏng vấn',
        path: '/dashboard?section=interviews',
        icon: (
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        ),
      },
    )

    return items
  }, [isAdmin, isInterviewer])

  return (
    <aside className="flex h-screen w-64 flex-col justify-between border-r border-slate-800 bg-[#0b172a] p-4 text-white shadow-xl select-none shrink-0">
      <div className="space-y-6">
        {/* Brand Header */}
        <Link
          to="/dashboard"
          className="flex items-center gap-3 px-2 pt-2 group cursor-pointer transition hover:opacity-90"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 font-bold text-white shadow-lg shadow-emerald-500/30 group-hover:scale-105 transition-transform">
            <svg
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-[19px] font-bold tracking-tight text-white">
              Smart CV Search
            </h1>
            <p className="text-[12px] font-normal text-slate-400">CV management.</p>
          </div>
        </Link>

        {/* Upload Button */}
        {!isAdmin && !isInterviewer && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-emerald-600/30 hover:from-emerald-500 hover:to-emerald-400 active:scale-[0.98] transition-all"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                />
              </svg>
              <span>Tải CV lên</span>
            </button>
          </div>
        )}

        {/* Navigation Menu */}
        <nav className="space-y-1 pt-2">
          {navItems.map((item) => {
            const isInterviews = item.path.includes('section=interviews')
            const isAvailability = item.path.includes('section=availability')
            const currentSection =
              location.search && typeof location.search === 'object'
                ? (location.search as { section?: string }).section
                : undefined

            const isActive = isInterviews
              ? location.pathname === '/dashboard' && currentSection === 'interviews'
              : isAvailability
                ? location.pathname === '/dashboard' && currentSection === 'availability'
                : item.path === '/dashboard'
                  ? location.pathname === '/dashboard' && (!currentSection || currentSection === 'overview')
                  : location.pathname.startsWith(item.path)

            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-[13.5px] transition-all ${
                  isActive
                    ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 shadow-inner font-semibold'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 font-medium'
                }`}
              >
                <span className={isActive ? 'text-emerald-400' : 'text-slate-400'}>
                  {item.icon}
                </span>
                <span>{item.name}</span>
              </Link>
            )
          })}
        </nav>
      </div>

      {/* User Profile Footer */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="w-full text-left rounded-2xl border border-slate-800 bg-slate-900/80 p-3 shadow-sm hover:border-slate-700 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-600 text-xs font-bold text-white shadow">
                {user?.firstName?.[0] ||
                  user?.email?.[0]?.toUpperCase() ||
                  'SA'}
              </div>
              <div className="truncate">
                <p className="truncate text-[13px] font-medium text-white">
                  {user?.fullname ||
                    (user?.firstName
                      ? `${user.firstName} ${user.lastName || ''}`.trim()
                      : user?.username || 'Admin User')}
                </p>
                <p className="truncate text-[11px] font-normal text-slate-400">
                  {user?.email || 'admin@smartrecruitment.io'}
                </p>
              </div>
            </div>
            <svg
              className={`h-4 w-4 text-slate-400 transition-transform ${isMenuOpen ? 'rotate-180 text-white' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 15l7-7 7 7"
              />
            </svg>
          </div>
        </button>

        {isMenuOpen && (
          <div className="absolute bottom-full left-0 mb-2 w-full rounded-2xl border border-slate-800 bg-[#0f1d32] p-1.5 shadow-2xl z-50">
            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false)
                setIsChangePasswordOpen(true)
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition"
            >
              <svg
                className="h-4 w-4 text-amber-400 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                />
              </svg>
              <span>Đổi mật khẩu</span>
            </button>
            <Link
              to="/dashboard"
              onClick={() => setIsMenuOpen(false)}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition"
            >
              <svg
                className="h-4 w-4 text-emerald-400 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6z"
                />
              </svg>
              <span>Bảng điều khiển</span>
            </Link>
          </div>
        )}
      </div>

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </aside>
  )
}
