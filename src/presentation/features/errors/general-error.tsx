import { m } from '@/paraglide/messages'
import { useNavigate, useRouter } from '@tanstack/react-router'

type GeneralErrorProps = React.HTMLAttributes<HTMLDivElement> & {
  minimal?: boolean
  error?: any
}

export function GeneralError({ minimal = false, error }: GeneralErrorProps) {
  const navigate = useNavigate()
  const { history } = useRouter()

  console.error('[GeneralError 500 caught]:', error)

  return (
    <div className={'h-svh w-full'}>
      <div className="m-auto flex h-full w-full flex-col items-center justify-center gap-2 p-4">
        {!minimal && (
          <h1 className="text-[7rem] leading-tight font-bold">500</h1>
        )}
        <span className="font-medium">{m.error_general_title()}</span>
        <p className="text-muted-foreground text-center">
          {m.error_general_description()}
        </p>

        {error && (
          <div className="mt-4 max-w-2xl w-full bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs font-mono text-rose-700 text-left overflow-auto max-h-60 shadow-sm">
            <p className="font-bold mb-1">Chi tiết lỗi:</p>
            <p className="font-semibold">{error?.message || error?.error?.message || String(error)}</p>
            {error?.stack && (
              <pre className="mt-2 text-[10px] text-stone-500 whitespace-pre-wrap">
                {error.stack}
              </pre>
            )}
          </div>
        )}

        {!minimal && (
          <div className="mt-6 flex gap-4">
            <button onClick={() => history.go(-1)}>{m.error_go_back()}</button>
            <button onClick={() => navigate({ to: '/' })}>
              {m.error_back_home()}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
