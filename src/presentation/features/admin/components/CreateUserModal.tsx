import { useState, type FormEvent } from 'react'
import { useCreateUser } from '@/presentation/hooks/users/useUsersManagement'
import type { UserGender, UserRole } from '@/domain/models/Users'

interface CreateUserModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function CreateUserModal({
  isOpen,
  onClose,
}: CreateUserModalProps) {
  const { mutateAsync: createUser, isPending } = useCreateUser()

  const [username, setUsername] = useState('')
  const [fullname, setFullname] = useState('')
  const [email, setEmail] = useState('')
  const [gender, setGender] = useState<UserGender>('male')
  const [role, setRole] = useState<UserRole>('hr')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  if (!isOpen) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    const cleanUsername = username.trim()
    const cleanFullname = fullname.trim()
    if (!/^[A-Za-z0-9_.-]+$/.test(cleanUsername)) {
      setErrorMsg(
        'Tên đăng nhập chỉ được chứa chữ cái không dấu, số và ký tự _ . -',
      )
      return
    }
    try {
      await createUser({
        username: cleanUsername,
        fullname: cleanFullname,
        email: email.trim().toLowerCase(),
        gender,
        role,
        phone_number: phoneNumber.trim() || null,
      })
      onClose()
      setUsername('')
      setFullname('')
      setEmail('')
      setPhoneNumber('')
      setErrorMsg(null)
    } catch (err: any) {
      setErrorMsg(
        err?.error?.message ||
          err?.response?.data?.detail ||
          err?.message ||
          'Không thể tạo tài khoản. Vui lòng kiểm tra lại thông tin.',
      )
    }
  }

  const generatedInitialPass = username.trim()
    ? `${username.trim()}123456`
    : '{username}123456'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200/90 dark:border-[#222E42] bg-white dark:bg-[#131926] p-6 shadow-2xl font-sans text-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 dark:border-[#222E42]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold text-sm">
              +
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Tạo tài khoản
              </h2>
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

          {/* Username */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tên đăng nhập (Username, 3–15 ký tự){' '}
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={15}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value)
                setErrorMsg(null)
              }}
              placeholder="VD: hrstaff01, hm_tech..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-600/15 shadow-xs"
            />
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Mật khẩu khởi tạo tự động:{' '}
              <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                {generatedInitialPass}
              </span>
            </p>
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

          {/* Email */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Email công việc <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setErrorMsg(null)
              }}
              placeholder="VD: a.nguyen@company.com"
              className="w-full rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none transition focus:border-emerald-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-emerald-600/15 shadow-xs"
            />
          </div>

          {/* Gender & Role */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                  <span>Đang xử lý...</span>
                </>
              ) : (
                'Tạo tài khoản'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
