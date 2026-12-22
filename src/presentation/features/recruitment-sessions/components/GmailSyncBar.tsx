// Thanh trạng thái kết nối Gmail, đồng bộ CV tự động và kết nối lại OAuth.
import { useCallback, useEffect, useState, type FC } from 'react'
import axios from 'axios'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { type GmailConnection } from '@/domain/models/EmailCvIntake'
import { toast } from 'sonner'

function gmailError(error: unknown): string {
  if (!axios.isAxiosError(error))
    return 'Không thể thực hiện thao tác. Vui lòng thử lại.'
  if (error.code === 'ECONNABORTED')
    return 'Hết thời gian chờ. Vui lòng kiểm tra lại danh sách CV tiếp nhận.'
  if (!error.response)
    return 'Không kết nối được backend. Kiểm tra backend và cấu hình proxy.'
  if (error.response.status === 401)
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
  if (error.response.status === 403)
    return 'Tài khoản không có quyền thực hiện thao tác này.'
  const data = error.response.data
  return typeof data?.detail === 'string'
    ? data.detail
    : typeof data?.message === 'string'
      ? data.message
      : 'Không thể xử lý yêu cầu. Vui lòng thử lại.'
}

interface GmailSyncBarProps {
  canReconnect?: boolean
}

function formatSyncTime(iso?: string | null): string {
  if (!iso) return 'Chưa có'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Chưa có'
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export const GmailSyncBar: FC<GmailSyncBarProps> = ({
  canReconnect = false,
}) => {
  const { emailCvRepository } = useRepository()
  const [connection, setConnection] = useState<GmailConnection | null>(null)
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const fetchConnection = useCallback(
    async (signal?: AbortSignal) => {
      if (!emailCvRepository?.connection) {
        if (!signal?.aborted) setLoading(false)
        return
      }
      try {
        setErrorMsg(null)
        const data = await emailCvRepository.connection(signal)
        if (!signal?.aborted) {
          setConnection(data)
        }
      } catch (err: unknown) {
        if (signal?.aborted) return
        setErrorMsg(gmailError(err))
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [emailCvRepository],
  )

  useEffect(() => {
    const controller = new AbortController()
    void fetchConnection(controller.signal)
    return () => controller.abort()
  }, [fetchConnection])

  const handleConnect = async () => {
    setConnecting(true)
    try {
      const data = await emailCvRepository.startOAuth()
      if (data?.authorization_url) {
        window.location.href = data.authorization_url
      } else {
        toast.error('Không nhận được đường dẫn xác thực Gmail.')
      }
    } catch (err: unknown) {
      toast.error(gmailError(err))
    } finally {
      setConnecting(false)
    }
  }

  const isConnected = Boolean(
    connection?.connected && !connection?.requires_reconnect,
  )
  const lastSyncAt =
    connection?.auto_sync?.last_success_at ||
    connection?.auto_sync?.last_checked_at ||
    null

  if (!canReconnect && (loading || (isConnected && !errorMsg))) {
    return null
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
            isConnected
              ? 'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-400'
              : 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-400'
          }`}
        >
          <svg
            className="w-4.5 h-4.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
        </div>

        <div className="min-w-0">
          {loading ? (
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Đang kiểm tra kết nối Gmail...
            </p>
          ) : errorMsg ? (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errorMsg}
            </p>
          ) : isConnected ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Đã kết nối Gmail:
                </span>
                <code className="rounded-md bg-slate-100 dark:bg-[#0E1522] px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {connection?.mailbox}
                </code>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  Quét tự động:{' '}
                  <strong className="text-slate-700 dark:text-slate-300">
                    {connection?.auto_sync?.enabled ? 'Đang bật' : 'Đang tắt'}
                  </strong>
                </span>
                <span>•</span>
                <span>
                  Lần quét gần nhất:{' '}
                  <strong className="text-slate-700 dark:text-slate-300">
                    {formatSyncTime(lastSyncAt)}
                  </strong>
                </span>
                {connection?.auto_sync?.last_error && (
                  <span className="text-rose-600 dark:text-rose-400">
                    • Lỗi gần nhất: {connection.auto_sync.last_error}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  {connection?.requires_reconnect
                    ? 'Cần kết nối lại Gmail tuyển dụng'
                    : 'Chưa kết nối Gmail tuyển dụng'}
                </span>
                {connection?.mailbox && (
                  <code className="rounded-md bg-slate-100 dark:bg-[#0E1522] px-2 py-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {connection.mailbox}
                  </code>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {connection?.configured === false
                  ? 'Backend chưa cấu hình thông số Gmail OAuth.'
                  : canReconnect
                    ? 'Kết nối Gmail để tự động nhận và phân loại CV theo phiên.'
                    : 'Gmail tuyển dụng đang mất kết nối. Vui lòng thông báo HR Manager để kết nối lại.'}
              </p>
            </>
          )}
        </div>
      </div>

      {canReconnect && !loading && connection?.configured !== false && (
        <div className="flex items-center gap-2 shrink-0">
          {!isConnected ? (
            <button
              type="button"
              disabled={connecting}
              onClick={handleConnect}
              style={{ backgroundColor: '#059669', color: '#ffffff' }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              {connecting
                ? 'Đang chuyển hướng...'
                : connection?.requires_reconnect
                  ? 'Kết nối lại Gmail'
                  : 'Kết nối Gmail'}
            </button>
          ) : (
            <button
              type="button"
              disabled={connecting}
              onClick={handleConnect}
              style={{ backgroundColor: '#059669', color: '#ffffff' }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              {connecting ? 'Đang chuyển hướng...' : 'Kết nối lại Gmail'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
