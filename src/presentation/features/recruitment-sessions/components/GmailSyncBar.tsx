import { useCallback, useEffect, useState, type FC } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import { type GmailConnection } from '@/domain/models/EmailCvIntake'
import { gmailError } from '@/infrastructure/services/gmailApi'
import { toast } from 'sonner'

interface GmailSyncBarProps {
  onSynced?: () => void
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

export const GmailSyncBar: FC<GmailSyncBarProps> = ({ onSynced }) => {
  const { emailCvRepository } = useRepository()
  const [connection, setConnection] = useState<GmailConnection | null>(null)
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const fetchConnection = useCallback(
    async (signal?: AbortSignal) => {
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

  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await emailCvRepository.sync(20)
      const parts = [
        `Đã quét ${res.messages_scanned} email`,
        `nhận ${res.imported} CV mới`,
        `bỏ qua ${res.skipped}`,
      ]
      if (res.failed > 0) parts.push(`lỗi ${res.failed}`)
      toast.success(`${parts.join(' • ')}.`)
      await fetchConnection()
      onSynced?.()
    } catch (err: unknown) {
      toast.error(gmailError(err))
    } finally {
      setSyncing(false)
    }
  }

  const isConnected = Boolean(
    connection?.connected && !connection?.requires_reconnect,
  )
  const lastSyncAt =
    connection?.auto_sync?.last_success_at ||
    connection?.auto_sync?.last_checked_at ||
    null

  return (
    <div className="mb-4 rounded-2xl border border-slate-200/80 dark:border-[#222E42] bg-white dark:bg-[#131926] px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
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
              Đang kiểm tra trạng thái kết nối Gmail tuyển dụng...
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
                  : 'Kết nối hộp thư Gmail để hệ thống tự động nhận và phân loại CV vào đúng phiên tuyển dụng.'}
              </p>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!loading && isConnected ? (
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <svg
              className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {syncing ? 'Đang quét mail...' : 'Quét mail mới'}
          </button>
        ) : !loading && connection?.configured !== false ? (
          <button
            type="button"
            disabled={connecting}
            onClick={handleConnect}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            {connecting ? 'Đang chuyển hướng...' : 'Kết nối Gmail'}
          </button>
        ) : null}
      </div>
    </div>
  )
}
