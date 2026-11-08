import { m } from '@/paraglide/messages'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { clearAuthStorage } from '@/shared/auth-storage'

type GeneralErrorProps = React.HTMLAttributes<HTMLDivElement> & {
  minimal?: boolean
  error?: any
  reset?: () => void
  info?: {
    componentStack?: string
  }
}

export function GeneralError({ minimal = false, error, reset }: GeneralErrorProps) {
  const navigate = useNavigate()
  const { history } = useRouter()

  if (error) {
    // eslint-disable-next-line no-console
    console.error('[GeneralError 500 caught by Router]:', error)
  }

  const errorMessage =
    error?.message ||
    error?.error?.message ||
    error?.statusText ||
    (typeof error === 'string' ? error : '')

  const handleLogoutAndLogin = () => {
    clearAuthStorage()
    window.location.assign('/auth/login')
  }

  return (
    <div className="h-svh w-full bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 transition-colors">
      <div className="m-auto flex h-full w-full flex-col items-center justify-center gap-2 p-4">
        {!minimal && (
          <h1 className="text-[7rem] leading-tight font-bold text-slate-900 dark:text-white">
            500
          </h1>
        )}
        <span className="font-semibold text-xl text-slate-800 dark:text-slate-100">
          {m.error_general_title()}
        </span>
        <p className="text-center max-w-md text-sm text-slate-500 dark:text-slate-400">
          {m.error_general_description()}
        </p>

        {import.meta.env.DEV && errorMessage && (
          <details className="mt-4 max-w-xl w-full text-left">
            <summary className="cursor-pointer text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 select-none">
              Chi tiết kỹ thuật (dành cho lập trình viên)
            </summary>
            <div className="mt-2 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/80 dark:bg-rose-950/30 p-3.5 text-xs font-mono text-rose-800 dark:text-rose-300 overflow-auto max-h-48">
              <p className="break-all font-semibold">{errorMessage}</p>
              {error?.stack && (
                <pre className="mt-2 text-[10px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap font-mono">
                  {error.stack}
                </pre>
              )}
            </div>
          </details>
        )}

        {!minimal && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {reset && (
              <button
                type="button"
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition"
                onClick={() => reset()}
              >
                Thử lại
              </button>
            )}
            <button
              type="button"
              className="px-4 py-2 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              onClick={() => history.go(-1)}
            >
              {m.error_go_back()}
            </button>
            <button
              type="button"
              className="px-4 py-2 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              onClick={() => navigate({ to: '/' })}
            >
              {m.error_back_home()}
            </button>
            <button
              type="button"
              className="px-4 py-2 rounded-xl text-sm font-medium bg-rose-600 text-white hover:bg-rose-700 transition"
              onClick={handleLogoutAndLogin}
            >
              Đăng xuất & Đăng nhập lại
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
