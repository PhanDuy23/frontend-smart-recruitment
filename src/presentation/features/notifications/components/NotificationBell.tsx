import { useEffect, useRef, useState, type FC } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/di/RepositoriesProvider'
import { type NotificationItem } from '@/domain/models/Notification'
import {
  NOTIFICATIONS_QUERY_KEY,
  NOTIFICATIONS_UNREAD_QUERY_KEY,
  useNotificationRealtime,
} from '@/presentation/hooks/notifications/useNotificationRealtime'
import { toast } from 'sonner'

interface NotificationBellProps {
  collapsed: boolean
  onOpenChange?: (open: boolean) => void
}

function formatRelativeTimeVi(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (diffSec < 60) return 'Vừa xong'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} phút trước`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} giờ trước`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay === 1) return 'Hôm qua'
  if (diffDay < 7) return `${diffDay} ngày trước`
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getResourceBadge(resourceType: string): {
  label: string
  className: string
} {
  switch (resourceType) {
    case 'jd':
      return {
        label: 'JD',
        className:
          'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
      }
    case 'recruitment_session':
      return {
        label: 'Phiên',
        className:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
      }
    case 'cv':
      return {
        label: 'Hồ sơ CV',
        className:
          'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
      }
    default:
      return {
        label: 'Hệ thống',
        className:
          'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      }
  }
}

export const NotificationBell: FC<NotificationBellProps> = ({
  collapsed,
  onOpenChange,
}) => {
  const { notificationRepository } = useRepository()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const [isOpen, setIsOpen] = useState(false)
  const onOpenChangeRef = useRef(onOpenChange)
  onOpenChangeRef.current = onOpenChange
  const prevOpenRef = useRef(false)

  useEffect(() => {
    if (prevOpenRef.current !== isOpen) {
      prevOpenRef.current = isOpen
      onOpenChangeRef.current?.(isOpen)
    }
  }, [isOpen])
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all')
  const [pageSize, setPageSize] = useState(15)
  const panelRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const { connected } = useNotificationRealtime(true)

  const unreadQuery = useQuery({
    queryKey: [NOTIFICATIONS_UNREAD_QUERY_KEY],
    queryFn: ({ signal }) => notificationRepository.unreadCount(signal),
    refetchInterval: connected ? false : 60000,
    retry: false,
  })

  const listQuery = useQuery({
    queryKey: [NOTIFICATIONS_QUERY_KEY, filterMode, pageSize],
    queryFn: ({ signal }) =>
      notificationRepository.list(
        {
          page: 1,
          page_size: pageSize,
          ...(filterMode === 'unread' ? { is_read: false } : {}),
        },
        signal,
      ),
    enabled: isOpen,
    retry: false,
  })

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationRepository.markAsRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATIONS_UNREAD_QUERY_KEY],
      })
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATIONS_QUERY_KEY],
      })
    },
  })

  const markAllReadMutation = useMutation({
    mutationFn: (beforeIso: string) =>
      notificationRepository.markAllAsRead(beforeIso),
    onSuccess: (updatedCount) => {
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATIONS_UNREAD_QUERY_KEY],
      })
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATIONS_QUERY_KEY],
      })
      if (updatedCount > 0) {
        toast.success(`Đã đánh dấu ${updatedCount} thông báo là đã đọc.`)
      } else {
        toast.info('Không còn thông báo chưa đọc.')
      }
    },
    onError: () => {
      toast.error('Không thể đánh dấu tất cả thông báo là đã đọc.')
    },
  })

  // Close on click outside or Escape
  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        panelRef.current &&
        !panelRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const unreadCount = unreadQuery.data ?? 0
  const items = listQuery.data?.items ?? []
  const total = listQuery.data?.total ?? 0
  const generatedAt = listQuery.data?.generated_at

  const handleItemClick = (item: NotificationItem) => {
    if (!item.read_at) {
      markReadMutation.mutate(item.id)
    }
    setIsOpen(false)

    if (item.resource_type === 'jd') {
      void navigate({ to: '/job-descriptions' })
    } else if (
      item.resource_type === 'recruitment_session' ||
      item.resource_type === 'cv'
    ) {
      void navigate({ to: '/recruitment-sessions' })
    } else {
      void navigate({ to: '/dashboard' })
    }
  }

  const handleMarkAllRead = () => {
    // Use server's generated_at timestamp so `before` is never in the future relative to backend clock
    const beforeIso = generatedAt || new Date(Date.now() - 2000).toISOString()
    markAllReadMutation.mutate(beforeIso)
  }

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className={`ws-nav-item w-full ${isOpen ? 'active' : ''}`}
        title={
          unreadCount > 0
            ? `Thông báo (${unreadCount} chưa đọc)`
            : 'Thông báo'
        }
        aria-label="Mở hộp thông báo"
        aria-expanded={isOpen}
      >
        <span className="ws-nav-icon relative">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
          {collapsed && unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-2 inline-flex min-w-[16px] h-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold leading-none text-white shadow-xs">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>
        {!collapsed && (
          <span className="ws-nav-label flex items-center justify-between flex-1 pr-1">
            <span>Thông báo</span>
            {unreadCount > 0 && (
              <span className="inline-flex min-w-[20px] h-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Danh sách thông báo"
          className={`fixed top-4 z-[80] w-[calc(100vw-24px)] sm:w-[390px] max-h-[78vh] flex flex-col rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl overflow-hidden ${
            collapsed ? 'left-3 sm:left-[84px]' : 'left-3 sm:left-[274px]'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-[#222E42] px-4 py-3 bg-slate-50/70 dark:bg-[#0E1522]/80">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Thông báo
              </h3>
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  connected ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                }`}
                title={
                  connected
                    ? 'Đang kết nối thông báo trực tiếp'
                    : 'Đang đồng bộ định kỳ'
                }
              />
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={markAllReadMutation.isPending}
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
                >
                  Đánh dấu đã đọc hết
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Đóng thông báo"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 border-b border-slate-100 dark:border-[#222E42] px-4 py-2 bg-white dark:bg-[#131926]">
            <button
              type="button"
              onClick={() => {
                setFilterMode('all')
                setPageSize(15)
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterMode('unread')
                setPageSize(15)
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                filterMode === 'unread'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span>Chưa đọc</span>
              {unreadCount > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[10px] font-bold ${
                    filterMode === 'unread'
                      ? 'bg-white/20 text-white'
                      : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          {/* List Body */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E293B]">
            {listQuery.isLoading ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Đang tải thông báo...
              </div>
            ) : listQuery.isError ? (
              <div className="py-10 px-4 text-center space-y-2">
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  Không thể tải danh sách thông báo.
                </p>
                <button
                  type="button"
                  onClick={() => void listQuery.refetch()}
                  className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-slate-400 dark:text-slate-500">
                {filterMode === 'unread'
                  ? 'Bạn đã đọc hết tất cả thông báo.'
                  : 'Chưa có thông báo nào.'}
              </div>
            ) : (
              items.map((item) => {
                const isUnread = !item.read_at
                const badge = getResourceBadge(item.resource_type)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3 transition cursor-pointer flex items-start gap-2.5 hover:bg-slate-50 dark:hover:bg-[#192235] ${
                      isUnread
                        ? 'bg-emerald-50/40 dark:bg-emerald-950/15'
                        : 'bg-white dark:bg-[#131926]'
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        isUnread ? 'bg-emerald-500' : 'bg-transparent'
                      }`}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0">
                          {formatRelativeTimeVi(item.created_at)}
                        </span>
                      </div>
                      <p
                        className={`text-xs leading-snug ${
                          isUnread
                            ? 'font-bold text-slate-900 dark:text-white'
                            : 'font-semibold text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-2">
                        {item.message}
                      </p>
                    </div>
                  </button>
                )
              })
            )}
          </div>

          {/* Footer: Load more */}
          {items.length < total && (
            <div className="border-t border-slate-100 dark:border-[#222E42] p-2.5 text-center bg-slate-50/50 dark:bg-[#0E1522]/60">
              <button
                type="button"
                disabled={listQuery.isFetching}
                onClick={() => setPageSize((prev) => prev + 15)}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
              >
                {listQuery.isFetching
                  ? 'Đang tải thêm...'
                  : `Xem thêm (${total - items.length} thông báo)`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
