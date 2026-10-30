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
    try {
      await updateUser({
        id: user.id,
        fullname: fullname.trim(),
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
          'Không thể cập nhật tài khoản. Vui lòng kiểm tra lại thông tin.',
      )
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl border border-stone-200/90 bg-white p-6 shadow-2xl font-sans">
        <div className="flex items-center justify-between pb-4 border-b border-stone-200/80">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-stone-800 border border-stone-200">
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
              <h2 className="text-lg font-bold text-stone-900">
                Chỉnh sửa tài khoản
              </h2>
              <p className="text-xs text-stone-500">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 p-1.5 rounded-lg hover:bg-stone-100 transition"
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
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Readonly info */}
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-stone-200/80 bg-stone-50/80 p-3 text-xs">
            <div>
              <span className="text-stone-500 font-medium">Tên đăng nhập:</span>
              <p className="font-semibold text-stone-900 mt-0.5">
                @{user.username}
              </p>
            </div>
            <div>
              <span className="text-stone-500 font-medium">Email:</span>
              <p className="font-semibold text-stone-900 mt-0.5 truncate">
                {user.email}
              </p>
            </div>
          </div>

          {/* Fullname */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-stone-700">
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
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Gender */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">
                Giới tính
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as UserGender)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
              >
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
              </select>
            </div>

            {/* Role */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">
                Vai trò (Role) <span className="text-rose-500">*</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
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
            <label className="text-xs font-semibold text-stone-700">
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
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
            />
          </div>

          {/* Action buttons */}
          <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-stone-200/80">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 shadow-xs transition"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-stone-800 active:scale-[0.98] disabled:opacity-50 transition"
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
