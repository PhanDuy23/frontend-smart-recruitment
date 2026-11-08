import { useState, useRef, useEffect } from 'react'
import { useLogout } from '@/presentation/hooks/auth/useLogout'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'
import { Link, useRouter, useLocation } from '@tanstack/react-router'
import ChangePasswordModal from '@/presentation/features/dashboard/components/ChangePasswordModal'

export default function Header() {
  const router = useRouter()
  const location = useLocation()
  const { user } = useAuth()
  const { logout, isPending } = useLogout()

  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const canAccessAdmin =
    user?.role?.id === Roles.ADMIN ||
    (typeof user?.role === 'string' &&
      (user.role as string).toLowerCase() === 'admin')

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = () => {
    setIsDropdownOpen(false)
    logout(() => {
      void router.navigate({
        to: '/auth/login',
        replace: true,
      })
    })
  }

  const displayName =
    user?.fullname ||
    (user?.firstName
      ? `${user.firstName} ${user.lastName || ''}`.trim()
      : user?.username || 'Người dùng')

  const userInitial = (displayName || 'U').charAt(0).toUpperCase()

  const navLinks = [
    { label: 'Bảng điều khiển', path: '/dashboard' },
    { label: 'Phiên tuyển dụng (JD)', path: '/job-descriptions' },
    { label: 'CV Hub', path: '/cv-hub' },
    { label: 'Hồ sơ cá nhân', path: '/profile' },
    ...(canAccessAdmin ? [{ label: 'Quản trị hệ thống', path: '/admin' }] : []),
  ]

  return (
    <>
      <header className="border-b border-stone-200/80 bg-white/95 text-stone-900 sticky top-0 z-40 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-2.5">
          {/* Logo & Navigation */}
          <div className="flex items-center gap-6">
            <Link
              className="flex items-center gap-2.5 text-base font-bold tracking-tight text-stone-900 hover:opacity-90 transition select-none"
              to="/dashboard"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-900 font-bold text-white shadow-sm">
                <svg
                  className="h-4 w-4"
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
              <span className="text-[19px] font-bold tracking-tight text-stone-900">
                Smart Recruitment
              </span>
            </Link>

            <nav className="hidden sm:flex items-center gap-1">
              {navLinks.map((link) => {
                const isActive = location.pathname.startsWith(link.path)
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`rounded-lg px-3 py-1.5 text-[13.5px] transition ${
                      isActive
                        ? 'bg-stone-100 text-stone-900 border border-stone-200/90 shadow-xs font-semibold'
                        : 'text-stone-600 hover:bg-stone-100/70 hover:text-stone-900 font-medium'
                    }`}
                  >
                    {link.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          {/* User Avatar Menu Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="flex items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 hover:bg-stone-50 hover:border-stone-300 transition-all cursor-pointer shadow-xs"
            >
              {user?.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={displayName}
                  className="h-7 w-7 rounded-lg object-cover border border-stone-200"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-stone-900 text-xs font-bold text-white shadow-sm">
                  {userInitial}
                </div>
              )}
              <div className="hidden text-left sm:block">
                <p className="text-[13px] font-medium text-stone-900 leading-tight truncate max-w-[140px]">
                  {displayName}
                </p>
                <p className="text-[11px] font-normal text-stone-500 leading-tight truncate max-w-[140px]">
                  {user?.email}
                </p>
              </div>
              <svg
                className={`h-3.5 w-3.5 text-stone-400 transition-transform duration-200 ${
                  isDropdownOpen ? 'rotate-180 text-stone-700' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            {/* Dropdown Menu */}
            {isDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100">
                {/* User info head */}
                <div className="px-3 py-2 border-b border-stone-100">
                  <p className="text-[13px] font-semibold text-stone-900 truncate">
                    {displayName}
                  </p>
                  <p className="text-[11px] font-normal text-stone-500 truncate">
                    {user?.email}
                  </p>
                  <div className="mt-1.5">
                    <span className="inline-flex items-center rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 border border-stone-200 uppercase tracking-wider">
                      {(typeof user?.role === 'string'
                        ? user.role
                        : user?.role?.name) || 'Member'}
                    </span>
                  </div>
                </div>

                {/* Dropdown Options */}
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDropdownOpen(false)
                      setIsChangePasswordOpen(true)
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-stone-700 hover:bg-stone-50 hover:text-stone-900 transition-colors"
                  >
                    <svg
                      className="h-4 w-4 text-amber-500 shrink-0"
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
                    to="/profile"
                    onClick={() => setIsDropdownOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-stone-700 hover:bg-stone-50 hover:text-stone-900 transition-colors"
                  >
                    <svg
                      className="h-4 w-4 text-stone-500 shrink-0"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                    <span>Thông tin cá nhân</span>
                  </Link>
                </div>

                <div className="border-t border-stone-100 pt-1">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <svg
                      className="h-4 w-4 text-rose-500 shrink-0"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                      />
                    </svg>
                    <span>{isPending ? 'Đang đăng xuất...' : 'Đăng xuất'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </>
  )
}
