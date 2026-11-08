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

type SortField = 'fullname' | 'username' | 'email' | 'role' | 'is_active' | 'created_at'

function SortIcon({
  field,
  currentField,
  direction,
}: {
  field: SortField
  currentField: SortField | null
  direction: 'asc' | 'desc'
}) {
  const isActive = field === currentField
  return (
    <span
      className={`inline-flex items-center ml-1.5 transition-colors ${
        isActive
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-slate-400/60 group-hover/th:text-slate-600 dark:text-slate-500/60 dark:group-hover/th:text-slate-300'
      }`}
    >
      {isActive ? (
        direction === 'asc' ? (
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
          </svg>
        ) : (
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        )
      ) : (
        <svg className="w-3.5 h-3.5 opacity-60 group-hover/th:opacity-100" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="m7 15 5 5 5-5M7 9l5-5 5 5" />
        </svg>
      )}
    </span>
  )
}

interface UserManagementViewProps {
  onOpenCreateModal?: () => void
}

export default function UserManagementView({
  onOpenCreateModal,
}: UserManagementViewProps) {
  // Query & filter states
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState<string>('all')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')

  // Sorting state
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')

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
      sort_by:
        sortField === 'is_active' || sortField === 'role'
          ? undefined
          : sortField || undefined,
      sort_order: sortField ? sortDirection : undefined,
    }
  }, [page, pageSize, searchTerm, selectedRole, selectedStatus, sortField, sortDirection])

  const { data, isLoading, isError, refetch } = useUsersList(queryParams)
  const { mutate: toggleStatus, isPending: isToggling } = useToggleUserStatus()

  const rawUsers: User[] = useMemo(() => data?.data || [], [data?.data])

  // Client-side sorting for instant reaction & custom fields
  const users: User[] = useMemo(() => {
    if (!sortField) return rawUsers
    return [...rawUsers].sort((a, b) => {
      let valA: any = a[sortField]
      let valB: any = b[sortField]

      if (valA === undefined || valA === null) valA = ''
      if (valB === undefined || valB === null) valB = ''

      if (typeof valA === 'string' && typeof valB === 'string') {
        const cmp = valA.localeCompare(valB, 'vi', { sensitivity: 'base' })
        return sortDirection === 'asc' ? cmp : -cmp
      }

      if (typeof valA === 'boolean' && typeof valB === 'boolean') {
        const numA = valA ? 1 : 0
        const numB = valB ? 1 : 0
        return sortDirection === 'asc' ? numA - numB : numB - numA
      }

      if (sortField === 'created_at') {
        const timeA = new Date(valA).getTime() || 0
        const timeB = new Date(valB).getTime() || 0
        return sortDirection === 'asc' ? timeA - timeB : timeB - timeA
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  }, [rawUsers, sortField, sortDirection])

  const pagination = data?.pagination || {
    total: users.length,
    page: 1,
    page_size: pageSize,
    skip: 0,
  }

  const total = pagination.total || users.length
  const totalPages = Math.max(
    1,
    Math.ceil(total / (pagination.page_size || pageSize)),
  )

  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, total)

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc')
      } else {
        setSortField(null)
        setSortDirection('asc')
      }
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      if (page <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages)
      } else if (page >= totalPages - 2) {
        pages.push(
          1,
          '...',
          totalPages - 3,
          totalPages - 2,
          totalPages - 1,
          totalPages,
        )
      } else {
        pages.push(1, '...', page - 1, page, page + 1, '...', totalPages)
      }
    }
    return pages
  }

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
              <option value="admin">Quản trị viên</option>
              <option value="hr_manager">Trưởng phòng HR</option>
              <option value="hr">Chuyên viên HR</option>
              <option value="hiring_manager">Quản lý tuyển dụng</option>
              <option value="technical_interviewer">Phỏng vấn kỹ thuật</option>
            </select>

            <select
              value={selectedStatus}
              onChange={handleStatusChange}
              className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 shadow-xs"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Hoạt động</option>
              <option value="inactive">Đã khóa</option>
            </select>

            <button
              id="admin-create-user-btn"
              type="button"
              onClick={handleCreateOpen}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition active:scale-[0.98]"
            >
              <svg
                className="w-4 h-4"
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
                <th
                  onClick={() => handleSort('fullname')}
                  className="group/th px-5 py-3.5 cursor-pointer select-none transition hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center">
                    <span>Họ và tên</span>
                    <SortIcon
                      field="fullname"
                      currentField={sortField}
                      direction={sortDirection}
                    />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('username')}
                  className="group/th px-4 py-3.5 cursor-pointer select-none transition hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center">
                    <span>Tên đăng nhập</span>
                    <SortIcon
                      field="username"
                      currentField={sortField}
                      direction={sortDirection}
                    />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('email')}
                  className="group/th px-4 py-3.5 cursor-pointer select-none transition hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center">
                    <span>Email</span>
                    <SortIcon
                      field="email"
                      currentField={sortField}
                      direction={sortDirection}
                    />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('role')}
                  className="group/th px-4 py-3.5 cursor-pointer select-none transition hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center">
                    <span>Vai trò (Role)</span>
                    <SortIcon
                      field="role"
                      currentField={sortField}
                      direction={sortDirection}
                    />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('is_active')}
                  className="group/th px-4 py-3.5 cursor-pointer select-none transition hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center">
                    <span>Trạng thái</span>
                    <SortIcon
                      field="is_active"
                      currentField={sortField}
                      direction={sortDirection}
                    />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('created_at')}
                  className="group/th px-4 py-3.5 cursor-pointer select-none transition hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center">
                    <span>Ngày tạo</span>
                    <SortIcon
                      field="created_at"
                      currentField={sortField}
                      direction={sortDirection}
                    />
                  </div>
                </th>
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

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-slate-50/50 dark:hover:bg-[#182235]/60 transition duration-100 select-none group"
                    >
                      {/* Name (Avatar removed) */}
                      <td className="px-5 py-3">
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
                                ? 'border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10'
                                : 'border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10'
                            }`}
                            title={
                              user.is_active
                                ? 'Khóa tài khoản'
                                : 'Kích hoạt tài khoản'
                            }
                          >
                            {user.is_active ? 'Khóa' : 'Mở khóa'}
                          </button>

                          {/* Edit button */}
                          <button
                            type="button"
                            onClick={() => setEditingUser(user)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#222E42] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2333] transition"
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

                          {/* Delete button */}
                          <button
                            type="button"
                            onClick={() => setDeletingUser(user)}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40 text-rose-500 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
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

        {/* Pagination Bar (Matching Dashboard Design in image 1) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-3.5 border-t border-slate-200/80 dark:border-[#222E42] bg-slate-50/40 dark:bg-[#101725] text-xs">
          {/* Left: Previous < Page numbers > Next */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition"
              aria-label="Trang trước"
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>

            {getPageNumbers().map((p, idx) => {
              if (p === '...') {
                return (
                  <span
                    key={`dots-${idx}`}
                    className="px-1 text-slate-400 dark:text-slate-500 text-xs font-semibold"
                  >
                    ...
                  </span>
                )
              }
              const pageNum = p as number
              const isActive = pageNum === page
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setPage(pageNum)}
                  className={`flex h-8 min-w-[32px] px-2 items-center justify-center rounded-lg text-xs font-semibold transition ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-[#1C2638] dark:text-white border border-slate-800 dark:border-[#2E3C54] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#151D2C] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {pageNum}
                </button>
              )
            })}

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A2333] hover:text-slate-900 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition"
              aria-label="Trang sau"
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </div>

          {/* Right: Showing X to Y of Z entries + Show N select */}
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Showing{' '}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {rangeStart} to {rangeEnd}
              </strong>{' '}
              of{' '}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {total}
              </strong>{' '}
              entries
            </span>

            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <label htmlFor="user-page-size" className="sr-only">
                Số bản ghi mỗi trang
              </label>
              <select
                id="user-page-size"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value))
                  setPage(1)
                }}
                className="rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                <option value={8}>Show 8</option>
                <option value={10}>Show 10</option>
                <option value={20}>Show 20</option>
                <option value={50}>Show 50</option>
              </select>
            </div>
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
