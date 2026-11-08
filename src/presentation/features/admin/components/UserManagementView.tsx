import { useState, useMemo } from 'react'
import {
  useUsersList,
  useToggleUserStatus,
} from '@/presentation/hooks/users/useUsersManagement'
import type { User, UserRole } from '@/domain/models/Users'
import CreateUserModal from './CreateUserModal'
import EditUserModal from './EditUserModal'
import DeleteUserModal from './DeleteUserModal'

const ROLE_LABELS: Record<UserRole, { label: string; badgeClass: string }> = {
  admin: {
    label: 'Quản trị viên',
    badgeClass:
      'bg-rose-500/10 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20',
  },
  hr_manager: {
    label: 'Trưởng phòng HR',
    badgeClass:
      'bg-purple-500/10 dark:bg-purple-500/15 text-purple-700 dark:text-purple-400 border border-purple-500/20',
  },
  hr: {
    label: 'Chuyên viên HR',
    badgeClass:
      'bg-sky-500/10 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400 border border-sky-500/20',
  },
  hiring_manager: {
    label: 'Quản lý tuyển dụng',
    badgeClass:
      'bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/20',
  },
  technical_interviewer: {
    label: 'Phỏng vấn kỹ thuật',
    badgeClass:
      'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20',
  },
}

interface UserManagementViewProps {
  onOpenCreateModal?: () => void
}

export default function UserManagementView({
  onOpenCreateModal,
}: UserManagementViewProps) {
  // Query & filter states
  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState<string>('all')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [deletingUser, setDeletingUser] = useState<User | null>(null)

  // API query
  const queryParams = useMemo(() => {
    return {
      page,
      page_size: pageSize,
      search: searchTerm.trim() || undefined,
      role: selectedRole !== 'all' ? (selectedRole as UserRole) : undefined,
      is_active:
        selectedStatus === 'active'
          ? true
          : selectedStatus === 'inactive'
            ? false
            : undefined,
    }
  }, [page, pageSize, searchTerm, selectedRole, selectedStatus])

  const { data, isLoading, isError, refetch } = useUsersList(queryParams)
  const { mutate: toggleStatus, isPending: isToggling } = useToggleUserStatus()

  const users: User[] = useMemo(() => data?.data || [], [data?.data])
  const pagination = data?.pagination || {
    total: users.length,
    page: 1,
    page_size: pageSize,
    skip: 0,
  }

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / pagination.page_size),
  )

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
  }

  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedRole(e.target.value)
    setPage(1)
  }

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedStatus(e.target.value)
    setPage(1)
  }

  const handleCreateOpen = () => {
    if (onOpenCreateModal) {
      onOpenCreateModal()
    } else {
      setIsCreateOpen(true)
    }
  }

  return (
    <div className="space-y-5 font-sans">
      {/* Filter, Search Bar & Add Button */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] p-4 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] dark:shadow-none">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {/* Search Input */}
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 dark:text-slate-500">
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo họ tên, email, tên đăng nhập..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] pl-10 pr-4 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-600/10 shadow-xs"
            />
          </form>

          {/* Role & Status Filter Dropdowns & Add User Button */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedRole}
              onChange={handleRoleChange}
              className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 shadow-xs"
            >
              <option value="all">Tất cả vai trò</option>
              <option value="admin">Quản trị viên (Admin)</option>
              <option value="hr_manager">Trưởng phòng HR</option>
              <option value="hr">Chuyên viên HR</option>
              <option value="hiring_manager">Quản lý tuyển dụng (HM)</option>
              <option value="technical_interviewer">
                Phỏng vấn viên kỹ thuật
              </option>
            </select>

            <select
              value={selectedStatus}
              onChange={handleStatusChange}
              className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 shadow-xs"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="inactive">Bị tạm khóa</option>
            </select>

            <button
              type="button"
              onClick={handleCreateOpen}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] px-4 py-2 text-xs font-semibold text-white shadow-sm active:scale-[0.98] transition"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                  d="M12 4v16m8-8H4"
                />
              </svg>
              <span>Tạo tài khoản</span>
            </button>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05)] dark:shadow-none">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-[#222E42] bg-slate-50/70 dark:bg-[#101725] text-xs font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                <th className="px-5 py-3.5">Họ và tên</th>
                <th className="px-4 py-3.5">Tên đăng nhập</th>
                <th className="px-4 py-3.5">Email</th>
                <th className="px-4 py-3.5">Vai trò (Role)</th>
                <th className="px-4 py-3.5">Trạng thái</th>
                <th className="px-4 py-3.5">Ngày tạo</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-[#1C2638]">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-slate-400 dark:text-slate-500"
                  >
                    <div className="inline-flex items-center gap-2">
                      <svg
                        className="h-4 w-4 animate-spin text-emerald-600"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      <span>Đang tải danh sách tài khoản...</span>
                    </div>
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-rose-500"
                  >
                    <p>Không thể tải danh sách tài khoản.</p>
                    <button
                      onClick={() => refetch()}
                      className="mt-2 text-xs font-semibold text-emerald-600 underline hover:text-emerald-500"
                    >
                      Thử lại
                    </button>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-slate-400 dark:text-slate-500"
                  >
                    Không tìm thấy tài khoản nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const roleMeta = ROLE_LABELS[user.role as UserRole] || {
                    label: user.role || 'Người dùng',
                    badgeClass:
                      'bg-slate-500/10 dark:bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/20',
                  }
                  const initial = (user.fullname || user.username || 'U')
                    .charAt(0)
                    .toUpperCase()

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-slate-50/50 dark:hover:bg-[#182235]/60 transition duration-100 select-none group"
                    >
                      {/* Name & Avatar */}
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#1A2333] font-bold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-[#222E42] text-xs">
                            {initial}
                          </div>
                          <div>
                            <span className="font-medium text-slate-900 dark:text-slate-100 block text-[13px]">
                              {user.fullname || 'Chưa cập nhật'}
                            </span>
                            {user.phone_number && (
                              <span className="text-[11px] text-slate-400 dark:text-slate-500 block font-mono">
                                {user.phone_number}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Username */}
                      <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400 text-xs">
                        @{user.username}
                      </td>

                      {/* Email */}
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400 text-xs">
                        {user.email}
                      </td>

                      {/* Role */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.label}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider border ${
                            user.is_active
                              ? 'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                              : 'bg-slate-500/10 dark:bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/20'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              user.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {user.is_active ? 'Hoạt động' : 'Đã khóa'}
                        </span>
                      </td>

                      {/* Created date */}
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-[11px]">
                        {user.created_at
                          ? new Date(user.created_at).toLocaleDateString(
                              'vi-VN',
                            )
                          : '—'}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Toggle Active status */}
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() =>
                              toggleStatus({
                                id: user.id,
                                is_active: !user.is_active,
                              })
                            }
                            className={`p-1.5 rounded-lg border transition text-[11px] font-medium ${
                              user.is_active
                                ? 'border-amber-200 dark:border-amber-900/50 bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/40'
                                : 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/40'
                            }`}
                            title={
                              user.is_active
                                ? 'Tạm khóa tài khoản'
                                : 'Mở khóa tài khoản'
                            }
                          >
                            {user.is_active ? 'Khóa' : 'Mở'}
                          </button>

                          {/* Edit User */}
                          <button
                            type="button"
                            onClick={() => setEditingUser(user)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2333] transition"
                            title="Chỉnh sửa thông tin"
                          >
                            <svg
                              className="w-3.5 h-3.5"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                              />
                            </svg>
                          </button>

                          {/* Delete User */}
                          <button
                            type="button"
                            onClick={() => setDeletingUser(user)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:border-rose-200 dark:hover:border-rose-900/50 transition"
                            title="Xóa tài khoản"
                          >
                            <svg
                              className="w-3.5 h-3.5"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-200/80 dark:border-[#222E42] bg-slate-50/40 dark:bg-[#101725] text-xs">
          <div className="text-slate-500 dark:text-slate-400">
            Hiển thị <strong className="text-slate-800 dark:text-slate-200">{users.length}</strong> /{' '}
            <strong className="text-slate-800 dark:text-slate-200">{pagination.total}</strong> tài khoản
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-2.5 py-1 font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2333] disabled:opacity-40 transition"
            >
              Trang trước
            </button>
            <span className="font-mono text-slate-600 dark:text-slate-400 px-1 font-medium">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-2.5 py-1 font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2333] disabled:opacity-40 transition"
            >
              Trang sau
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <CreateUserModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />

      <EditUserModal
        user={editingUser}
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
      />

      <DeleteUserModal
        user={deletingUser}
        isOpen={!!deletingUser}
        onClose={() => setDeletingUser(null)}
      />
    </div>
  )
}
