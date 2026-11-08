import { useState } from 'react'

interface CVFileViewerModalProps {
  isOpen: boolean
  onClose: () => void
  fileName: string
  fileUrl: string
  fileSize?: number | string
}

export default function CVFileViewerModal({
  isOpen,
  onClose,
  fileName,
  fileUrl,
  fileSize,
}: CVFileViewerModalProps) {
  const [isLoading, setIsLoading] = useState(true)

  const isDocx =
    fileName.toLowerCase().endsWith('.docx') ||
    fileUrl.toLowerCase().endsWith('.docx')

  if (!isOpen) return null

  const handleOpenInNewTab = () => {
    if (fileUrl) {
      window.open(fileUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const handleDownload = () => {
    if (!fileUrl) return
    const a = document.createElement('a')
    a.href = fileUrl
    a.download = fileName || (isDocx ? 'cv-document.docx' : 'cv-document.pdf')
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/70 p-3 sm:p-6 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative flex h-[92vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden ring-1 ring-stone-900/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200 bg-stone-50/90 px-5 py-3 backdrop-blur">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold shadow-sm ${
                isDocx
                  ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-200/50'
                  : 'bg-rose-100 text-rose-700 ring-1 ring-rose-200/50'
              }`}
            >
              {isDocx ? 'DOCX' : 'PDF'}
            </span>
            <div className="min-w-0">
              <h3
                className="truncate text-sm font-semibold text-stone-900"
                title={fileName}
              >
                {fileName || 'Tài liệu CV'}
              </h3>
              {fileSize && (
                <p className="text-[11px] text-stone-500 font-medium">
                  {typeof fileSize === 'number'
                    ? `${(fileSize / 1024).toFixed(1)} KB`
                    : fileSize}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenInNewTab}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm hover:bg-stone-50 hover:text-stone-900 transition"
              title="Mở trong tab mới của trình duyệt"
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
                  d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                />
              </svg>
              <span className="hidden sm:inline">Mở tab mới</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm hover:bg-stone-50 hover:text-stone-900 transition"
              title="Tải tệp này về máy"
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
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                />
              </svg>
              <span className="hidden sm:inline">Tải về</span>
            </button>

            <div className="mx-1 h-5 w-px bg-stone-200" />

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-200 hover:text-stone-700 transition"
              title="Đóng bản xem trước (Esc)"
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

        {/* Viewer content */}
        <div className="relative flex-1 bg-stone-100">
          {!fileUrl ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <p className="text-sm font-semibold text-stone-700">
                Không tìm thấy đường dẫn tệp
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Tệp CV này chưa có đường dẫn hợp lệ trên hệ thống.
              </p>
            </div>
          ) : isDocx ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center bg-stone-50">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 shadow-sm ring-4 ring-blue-50">
                <svg
                  className="h-10 w-10"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <h4 className="max-w-md truncate text-base font-bold text-stone-900">
                {fileName || 'Tài liệu Word (DOCX)'}
              </h4>
              <p className="mt-2 max-w-md text-xs text-stone-500 leading-relaxed">
                Tài liệu định dạng Word (.docx). Trình duyệt không thể hiển thị
                trực tiếp tệp Word, bạn có thể tải tệp về để mở trên Microsoft
                Word hoặc Google Docs.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-700 active:scale-95 transition"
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
                      d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                    />
                  </svg>
                  Tải tệp DOCX về máy
                </button>
                <button
                  type="button"
                  onClick={handleOpenInNewTab}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 shadow-sm hover:bg-stone-50 transition"
                >
                  Mở liên kết
                </button>
              </div>
            </div>
          ) : (
            <>
              {isLoading && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-stone-50">
                  <svg
                    className="h-8 w-8 animate-spin text-blue-600"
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
                  <p className="text-xs font-medium text-stone-500">
                    Đang tải tài liệu PDF...
                  </p>
                </div>
              )}
              <iframe
                src={fileUrl}
                title={fileName}
                onLoad={() => setIsLoading(false)}
                className="h-full w-full border-0 bg-stone-100"
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
