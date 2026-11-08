import { useState, useEffect, type FormEvent } from 'react'
import { useUpdateUser } from '@/presentation/hooks/users/useUsersManagement'
import type { User, UserGender, UserRole } from '@/domain/models/Users'

interface EditUserModalProps {
  user: User | null
  isOpen: boolean
  onClose: () => void
}

export default function EditUserModal({
  user,
  isOpen,
  onClose,
}: EditUserModalProps) {
  const { mutateAsync: updateUser, isPending } = useUpdateUser()

  const [fullname, setFullname] = useState('')
  const [gender, setGender] = useState<UserGender>('male')
  const [role, setRole] = useState<UserRole>('hr')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (user) {
      setFullname(user.fullname || '')
      setGender((user.gender as UserGender) || 'male')
      setRole((user.role as UserRole) || 'hr')
      setPhoneNumber(user.phone_number || '')
      setErrorMsg(null)
    }
  }, [user])

  if (!isOpen || !user) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    const cleanFullname = fullname.trim()
    if (!cleanFullname) {
      setErrorMsg('Vui lòng nhập họ và tên.')
      return
    }
    try {
      await updateUser({
        id: user.id,
        fullname: cleanFullname,
        gender,
        role,
        phone_number: phoneNumber.trim() || null,
      })
      onClose()
    } catch (err: any) {
      setErrorMsg(
        err?.error?.message ||
          err?.response?.data?.detail ||
          err?.message ||
          'Không thể cập nhật tài khoản. Vui lòng thử lại.',
      )
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200/90 dark:border-[#222E42] bg-white dark:bg-[#131926] p-6 shadow-2xl font-sans text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 dark:border-[#222E42]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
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
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Chỉnh sửa tài khoản
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1A2333] transition"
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
                strokeWidth="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Readonly info */}
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200/80 dark:border-[#222E42] bg-slate-50/80 dark:bg-[#0E1522] p-3 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400 font-medium">Tên đăng nhập:</span>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                @{user.username}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 font-medium">Email:</span>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                {user.email}
              </p>
            </div>
          </div>

          {/* Fullname */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Họ và tên <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={50}
              value={fullname}
              onChange={(e) => {
                setFullname(e.target.value)
                setErrorMsg(null)
              }}
              placeholder="VD: Nguyễn Văn A"
              className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-600/15 shadow-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Gender */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Giới tính
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as UserGender)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 shadow-xs"
              >
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
                <option value="other">Khác</option>
              </select>
            </div>

            {/* Role */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Vai trò (Role) <span className="text-rose-500">*</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 shadow-xs"
              >
                <option value="admin">Quản trị viên (Admin)</option>
                <option value="hr_manager">Trưởng phòng HR (HR Manager)</option>
                <option value="hr">Chuyên viên tuyển dụng (HR)</option>
                <option value="hiring_manager">Quản lý tuyển dụng (HM)</option>
                <option value="technical_interviewer">
                  Phỏng vấn viên kỹ thuật
                </option>
              </select>
            </div>
          </div>

          {/* Phone Number */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Số điện thoại
            </label>
            <input
              type="tel"
              maxLength={15}
              value={phoneNumber}
              onChange={(e) => {
                setPhoneNumber(e.target.value)
                setErrorMsg(null)
              }}
              placeholder="VD: 0912345678"
              className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-600/15 shadow-xs"
            />
          </div>

          {/* Action buttons */}
          <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-slate-200/80 dark:border-[#222E42]">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A2333] shadow-xs transition"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-[#059669] hover:bg-[#047857] px-5 py-2 text-xs font-semibold text-white shadow-sm active:scale-[0.98] disabled:opacity-50 transition"
            >
              {isPending ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin text-white"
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
                  <span>Đang lưu...</span>
                </>
              ) : (
                'Lưu thay đổi'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
