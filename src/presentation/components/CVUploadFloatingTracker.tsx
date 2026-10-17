import { useState } from 'react'
import {
  useCvUploadQueue,
  type UploadTaskItem,
} from '@/presentation/provider/cv-upload/CvUploadQueueContext'

export default function CVUploadFloatingTracker() {
  const {
    tasks,
    isTrackerOpen,
    setIsTrackerOpen,
    isTrackerCollapsed,
    setIsTrackerCollapsed,
    retryTask,
    removeTask,
    clearCompleted,
    stats,
  } = useCvUploadQueue()

  // Tab filter bên trong tracker (Tất cả / Đang chạy / Lỗi)
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'failed'>('all')

  if (!isTrackerOpen || tasks.length === 0) return null

  const filteredTasks = tasks.filter((t) => {
    if (filterTab === 'active') {
      return (
        t.status === 'queued' ||
        t.status === 'uploading' ||
        t.status === 'processing'
      )
    }
    if (filterTab === 'failed') {
      return t.status === 'failed'
    }
    return true
  })

  // ── GIAO DIỆN KHI THU GỌN (Pill Bar) ──────────────────────────────────────────
  if (isTrackerCollapsed) {
    return (
      <div className="fixed bottom-5 right-5 z-50 animate-in slide-in-from-bottom-3 duration-200">
        <button
          type="button"
          onClick={() => setIsTrackerCollapsed(false)}
          className="group flex items-center gap-3 rounded-full border border-stone-200/90 bg-white/95 px-4 py-2.5 shadow-xl backdrop-blur-md transition hover:border-blue-400 hover:shadow-2xl"
          title="Bấm để mở rộng bảng theo dõi tải CV"
        >
          {stats.hasActiveTasks ? (
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-blue-600" />
            </span>
          ) : stats.failed > 0 ? (
            <span className="h-3 w-3 rounded-full bg-rose-500" />
          ) : (
            <span className="h-3 w-3 rounded-full bg-emerald-500" />
          )}

          <div className="flex items-center gap-2 text-xs font-semibold text-stone-800">
            <span>
              {stats.hasActiveTasks
                ? `Đang tải & xử lý (${stats.completed}/${stats.total})`
                : stats.failed > 0
                  ? `Hoàn tất (${stats.failed} lỗi)`
                  : 'Tải CV hoàn tất'}
            </span>
            {stats.failed > 0 && (
              <span className="rounded-full bg-rose-100 px-1.5 py-0.2 text-[10px] font-bold text-rose-700">
                {stats.failed} lỗi
              </span>
            )}
          </div>

          <svg
            className="h-4 w-4 text-stone-400 group-hover:text-stone-700 transition"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4.5 15.75l7.5-7.5 7.5 7.5"
            />
          </svg>
        </button>
      </div>
    )
  }

  // ── GIAO DIỆN KHI MỞ RỘNG (Expanded Panel) ────────────────────────────────────
  return (
    <div className="fixed bottom-5 right-5 z-50 flex w-[390px] max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-stone-200 bg-white shadow-2xl overflow-hidden font-sans ring-1 ring-stone-900/5 animate-in slide-in-from-bottom-5 duration-200">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/90 px-4 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          {stats.hasActiveTasks ? (
            <svg
              className="h-4 w-4 animate-spin text-blue-600"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v8H4z"
              />
            </svg>
          ) : (
            <svg
              className="h-4 w-4 text-emerald-600"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2.5}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4.5 12.75l6 6 9-13.5"
              />
            </svg>
          )}
          <h4 className="text-xs font-bold text-stone-900">
            Tiến trình tải CV nền ({stats.completed}/{stats.total})
          </h4>
        </div>

        <div className="flex items-center gap-1">
          {/* Nút thu gọn */}
          <button
            type="button"
            onClick={() => setIsTrackerCollapsed(true)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-200 hover:text-stone-700 transition"
            title="Thu gọn bảng"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 8.25l-7.5 7.5-7.5-7.5"
              />
            </svg>
          </button>

          {/* Nút đóng hoàn toàn bảng (chỉ ẩn giao diện, không hủy tác vụ) */}
          <button
            type="button"
            onClick={() => setIsTrackerOpen(false)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-200 hover:text-stone-700 transition"
            title="Ẩn bảng theo dõi (tác vụ nền vẫn tiếp tục chạy)"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Thống kê tổng quan */}
      <div className="grid grid-cols-4 gap-2 border-b border-stone-100 bg-white px-4 py-2.5 text-center text-[11px]">
        <div>
          <span className="block font-bold text-stone-900">{stats.total}</span>
          <span className="text-stone-400 font-medium">Tổng tệp</span>
        </div>
        <div>
          <span className="block font-bold text-blue-600">
            {stats.uploading + stats.processing + stats.queued}
          </span>
          <span className="text-stone-400 font-medium">Đang xử lý</span>
        </div>
        <div>
          <span className="block font-bold text-emerald-600">
            {stats.completed}
          </span>
          <span className="text-stone-400 font-medium">Xong</span>
        </div>
        <div>
          <span className="block font-bold text-rose-600">{stats.failed}</span>
          <span className="text-stone-400 font-medium">Lỗi</span>
        </div>
      </div>

      {/* Bộ lọc tab con & hành động dọn dẹp */}
      <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/50 px-4 py-1.5 text-[11px]">
        <div className="flex items-center gap-1 font-medium">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`rounded-md px-2 py-0.5 transition ${
              filterTab === 'all'
                ? 'bg-white font-bold text-stone-900 shadow-sm'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Tất cả
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('active')}
            className={`rounded-md px-2 py-0.5 transition ${
              filterTab === 'active'
                ? 'bg-white font-bold text-stone-900 shadow-sm'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Đang chạy
          </button>
          {stats.failed > 0 && (
            <button
              type="button"
              onClick={() => setFilterTab('failed')}
              className={`rounded-md px-2 py-0.5 transition ${
                filterTab === 'failed'
                  ? 'bg-white font-bold text-rose-700 shadow-sm'
                  : 'text-rose-500 hover:text-rose-800'
              }`}
            >
              Lỗi ({stats.failed})
            </button>
          )}
        </div>

        {stats.completed > 0 && (
          <button
            type="button"
            onClick={clearCompleted}
            className="text-[11px] font-medium text-stone-400 hover:text-stone-700 transition"
            title="Xóa các mục đã xong khỏi bảng theo dõi"
          >
            Xóa đã xong
          </button>
        )}
      </div>

      {/* Danh sách tệp (Scrollable) */}
      <div className="max-h-[300px] overflow-y-auto divide-y divide-stone-100 p-2 space-y-1">
        {filteredTasks.length === 0 ? (
          <p className="py-6 text-center text-xs text-stone-400">
            Không có tệp nào trong mục này.
          </p>
        ) : (
          filteredTasks.map((task) => (
            <TaskItemRow
              key={task.id}
              task={task}
              onRetry={() => retryTask(task.id)}
              onRemove={() => removeTask(task.id)}
            />
          ))
        )}
      </div>
    </div>
  )
}

function TaskItemRow({
  task,
  onRetry,
  onRemove,
}: {
  task: UploadTaskItem
  onRetry: () => void
  onRemove: () => void
}) {
  const formatSize = (bytes: number) => {
    if (!bytes) return ''
    return `${(bytes / 1024).toFixed(1)} KB`
  }

    const isDocx = task.fileName.toLowerCase().endsWith('.docx')

    return (
      <div className="rounded-xl border border-stone-100 bg-white p-3 hover:border-stone-200 transition">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold ${
                isDocx
                  ? 'bg-blue-50 text-blue-600'
                  : 'bg-rose-50 text-rose-600'
              }`}
            >
              {isDocx ? 'DOCX' : 'PDF'}
            </span>
          <div className="min-w-0">
            <p
              className="truncate text-xs font-semibold text-stone-800"
              title={task.fileName}
            >
              {task.fileName}
            </p>
            <p className="text-[10px] text-stone-400">
              {formatSize(task.fileSize)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Badge trạng thái */}
          <StatusBadge status={task.status} />

          {/* Nút hủy / xóa */}
          <button
            type="button"
            onClick={onRemove}
            className="flex h-5 w-5 items-center justify-center rounded text-stone-300 hover:bg-stone-100 hover:text-stone-600 transition"
            title="Xóa khỏi danh sách"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Tiến trình trực quan */}
      <div className="mt-2.5">
        {task.status === 'uploading' && (
          <div>
            <div className="flex items-center justify-between text-[10px] font-medium text-stone-500 mb-1">
              <span>Đang tải tệp lên máy chủ...</span>
              <span>{task.uploadProgress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
              <div
                className="h-full bg-blue-600 transition-all duration-300 ease-out"
                style={{ width: `${task.uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {task.status === 'processing' && (
          <div>
            <div className="flex items-center justify-between text-[10px] font-medium text-indigo-600 mb-1">
              <span className="flex items-center gap-1">
                <svg
                  className="h-3 w-3 animate-spin"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8H4z"
                  />
                </svg>
                AI đang trích xuất thông tin hồ sơ...
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-indigo-100">
              <div className="h-full w-2/3 bg-indigo-600 animate-[pulse_1.2s_ease-in-out_infinite] rounded-full" />
            </div>
          </div>
        )}

        {task.status === 'failed' && (
          <div className="rounded-lg bg-rose-50/80 p-2 text-[11px] text-rose-700">
            <p className="line-clamp-2">{task.errorMessage || 'Lỗi xử lý'}</p>
            <div className="mt-1.5 flex items-center justify-end">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-[10px] font-semibold text-rose-700 shadow-sm border border-rose-200 hover:bg-rose-100 transition"
              >
                <svg
                  className="h-3 w-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
                  />
                </svg>
                Thử lại
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: UploadTaskItem['status'] }) {
  switch (status) {
    case 'queued':
      return (
        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
          Chờ
        </span>
      )
    case 'uploading':
      return (
        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 border border-blue-200/60">
          Đang tải lên
        </span>
      )
    case 'processing':
      return (
        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 border border-indigo-200/60">
          Đang xử lý
        </span>
      )
    case 'completed':
      return (
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200/60">
          Xong
        </span>
      )
    case 'failed':
      return (
        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200/60">
          Lỗi
        </span>
      )
  }
}
