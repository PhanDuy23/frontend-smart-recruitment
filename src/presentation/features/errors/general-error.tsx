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
    <div className={'h-svh w-full'}>
      <div className="m-auto flex h-full w-full flex-col items-center justify-center gap-2 p-4">
        {!minimal && (
          <h1 className="text-[7rem] leading-tight font-bold text-stone-900">500</h1>
        )}
        <span className="font-medium text-lg text-stone-800">{m.error_general_title()}</span>
        <p className="text-muted-foreground text-center max-w-md text-sm text-stone-500">
          {m.error_general_description()}
        </p>

        {errorMessage && (
          <div className="mt-4 max-w-2xl w-full rounded-xl border border-rose-200 bg-rose-50/90 p-4 text-xs font-mono text-rose-800 shadow-xs overflow-auto max-h-52 text-left">
            <p className="font-bold text-rose-900 mb-1">Chi tiết lỗi hệ thống:</p>
            <p className="break-all">{errorMessage}</p>
            {error?.stack && (
              <pre className="mt-2 text-[10px] text-stone-600 whitespace-pre-wrap font-mono">
                {error.stack}
              </pre>
            )}
          </div>
        )}

        {!minimal && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {reset && (
              <button
                type="button"
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-stone-900 text-white hover:bg-stone-800 transition"
                onClick={() => reset()}
              >
                Thử lại
              </button>
            )}
            <button
              type="button"
              className="px-4 py-2 rounded-xl text-sm font-medium border border-stone-300 text-stone-700 hover:bg-stone-100 transition"
              onClick={() => history.go(-1)}
            >
              {m.error_go_back()}
            </button>
            <button
              type="button"
              className="px-4 py-2 rounded-xl text-sm font-medium border border-stone-300 text-stone-700 hover:bg-stone-100 transition"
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
