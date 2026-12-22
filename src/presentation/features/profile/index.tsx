// Trang thông tin tài khoản cá nhân của người dùng đang đăng nhập.
import { useAuth } from '@/presentation/provider/auth/auth-provider'

export default function ProfilePage() {
  const { user } = useAuth()

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <section className="rounded-2xl border border-slate-800 bg-[#0b172a] p-8 shadow-xl">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Hồ sơ cá nhân
        </h1>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#0f1d32] p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Họ và tên
            </p>
            <p className="mt-2 text-base font-semibold text-white">
              {[user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
                'Chưa cập nhật'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0f1d32] p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Email
            </p>
            <p className="mt-2 text-base font-semibold text-white">
              {user?.email || 'Chưa cập nhật'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0f1d32] p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Nguồn đăng nhập
            </p>
            <p className="mt-2 text-base font-semibold text-white">
              {user?.provider || 'Chưa cập nhật'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0f1d32] p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Vai trò
            </p>
            <p className="mt-2 text-base font-semibold text-blue-400 uppercase tracking-wide">
              {(typeof user?.role === 'string'
                ? user.role
                : user?.role?.name) || 'Chưa cập nhật'}
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
