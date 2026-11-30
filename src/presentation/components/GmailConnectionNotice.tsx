import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { gmailApi, gmailError } from '@/infrastructure/services/gmailApi'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { toast } from 'sonner'

export const gmailConnectionQueryKey = ['recruitment-gmail-connection']

export function useGmailConnection() {
  const { user } = useAuth()
  const role = typeof user?.role === 'string' ? user.role : user?.role?.name
  return useQuery({
    enabled: ['hr', 'hr_manager'].includes(role?.toLowerCase() || ''),
    queryKey: gmailConnectionQueryKey,
    queryFn: ({ signal }) => gmailApi.connection(signal),
    retry: false,
    staleTime: 30000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  })
}

export default function GmailConnectionNotice() {
  const connection = useGmailConnection()
  const { user } = useAuth()
  const [connecting, setConnecting] = useState(false)
  const role = typeof user?.role === 'string' ? user.role : user?.role?.name
  const manager = role?.toLowerCase() === 'hr_manager'
  const data = connection.data
  const healthy = !connection.isError && data?.connected
  const connect = async () => {
    const popup = window.open(
      'about:blank',
      'recruitment-gmail',
      'width=650,height=750',
    )
    if (!popup) {
      toast.error('Cho phép cửa sổ bật lên để kết nối Gmail.')
      return
    }
    setConnecting(true)
    try {
      const result = await gmailApi.start()
      popup.location.href = result.authorization_url
      toast.info(
        'Hoàn tất kết nối trong cửa sổ Google, sau đó quay lại và bấm Kiểm tra lại.',
      )
    } catch (error) {
      popup.close()
      toast.error(gmailError(error))
    } finally {
      setConnecting(false)
    }
  }

  return (
    <div
      role="status"
      className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${healthy ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-950'}`}
    >
      <div>
        <strong>Kết nối Gmail tuyển dụng</strong>
        <p className="mt-1">
          {connection.isPending
            ? 'Đang kiểm tra kết nối…'
            : connection.isError
              ? `Không kiểm tra được kết nối: ${gmailError(connection.error)}`
              : !data?.configured
                ? 'Gmail chưa được cấu hình trên backend. Liên hệ quản trị hệ thống.'
                : healthy
                  ? `● Đã kết nối: ${data.mailbox}`
                  : data?.requires_reconnect
                    ? 'Quyền truy cập Gmail cần được cấp lại.'
                    : 'Hộp thư tuyển dụng chưa được kết nối.'}
        </p>
        {!connection.isError && data?.configured && !healthy && !manager && (
          <p>
            Liên hệ HR Manager để kết nối Gmail. Bạn vẫn có thể xem CV đã có.
          </p>
        )}
      </div>
      <div className="flex gap-2">
        {manager && data?.configured && !healthy && !connection.isError && (
          <button
            type="button"
            className="rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
            disabled={connecting || connection.isFetching}
            onClick={() => void connect()}
          >
            {connecting
              ? 'Đang mở Google…'
              : data.requires_reconnect
                ? 'Kết nối lại Gmail'
                : 'Kết nối Gmail'}
          </button>
        )}
        <button
          type="button"
          disabled={connection.isFetching}
          onClick={() => void connection.refetch()}
          className="rounded-lg border px-3 py-2 disabled:opacity-50"
        >
          {connection.isFetching ? 'Đang kiểm tra…' : 'Kiểm tra lại'}
        </button>
      </div>
    </div>
  )
}
