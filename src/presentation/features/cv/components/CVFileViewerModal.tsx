import { lazy, Suspense, useEffect, useState } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'

const PdfHighlightViewer = lazy(() =>
  import('./PdfHighlightViewer').then((m) => ({
    default: m.PdfHighlightViewer,
  })),
)

interface CVFileViewerModalProps {
  isOpen: boolean
  onClose: () => void
  fileName: string
  fileUrl: string
  fileSize?: number | string
  cvId?: string
  highlightTerms?: string[]
  zIndexClass?: string
}

export default function CVFileViewerModal({
  isOpen,
  onClose,
  fileName,
  fileUrl,
  fileSize,
  cvId,
  highlightTerms = [],
  zIndexClass = 'z-50',
}: CVFileViewerModalProps) {
  const { cvRepository } = useRepository()
  const [isLoading, setIsLoading] = useState(true)
  const [fileBlob, setFileBlob] = useState<Blob | null>(null)
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [blobType, setBlobType] = useState<string | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [useIframeFallback, setUseIframeFallback] = useState(false)

  useEffect(() => {
    let active = true
    let createdUrl: string | null = null

    if (!isOpen) {
      setIsLoading(false)
      setFetchError(null)
      setFileBlob(null)
      setUseIframeFallback(false)
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl)
        setBlobUrl(null)
      }
      return
    }

    // If cvId is provided, fetch via backend download endpoint to bypass private S3 restrictions
    if (cvId) {
      setIsLoading(true)
      setFetchError(null)
      setFileBlob(null)
      setUseIframeFallback(false)
      cvRepository
        .downloadCvFile(cvId)
        .then((blob) => {
          if (!active) return
          createdUrl = URL.createObjectURL(blob)
          setFileBlob(blob)
          setBlobUrl(createdUrl)
          setBlobType(blob.type)
          setIsLoading(false)
        })
        .catch(async (err) => {
          if (!active) return
          console.error('Failed to load CV file blob:', err)
          let msg =
            err?.response?.data?.detail ||
            err?.message ||
            'Không thể tải tệp CV từ máy chủ.'
          if (err?.response?.data instanceof Blob) {
            try {
              const text = await err.response.data.text()
              const json = JSON.parse(text)
              if (json?.detail) msg = json.detail
            } catch {
              // ignore parse error
            }
          }
          setFetchError(msg)
          setIsLoading(false)
        })
    } else if (fileUrl) {
      setIsLoading(false)
      setFetchError(null)
    }

    return () => {
      active = false
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [isOpen, cvId, fileUrl])

  if (!isOpen) return null

  const isS3 = Boolean(
    fileUrl?.startsWith('s3://') || fileUrl?.includes('.amazonaws.com'),
  )
  const effectiveUrl = blobUrl || (!cvId && !isS3 && fileUrl ? fileUrl : null)
  const lowerName = (fileName || '').toLowerCase()
  const lowerUrl = (effectiveUrl || '').toLowerCase()

  const isDocx =
    lowerName.endsWith('.docx') ||
    lowerUrl.endsWith('.docx') ||
    blobType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

  const isImage =
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.webp') ||
    lowerName.endsWith('.gif') ||
    lowerName.endsWith('.svg') ||
    Boolean(blobType?.startsWith('image/'))

  const extTag = isDocx
    ? 'DOCX'
    : isImage
      ? (lowerName.split('.').pop() || 'IMG').toUpperCase()
      : 'PDF'

  const handleOpenInNewTab = () => {
    if (effectiveUrl) {
      window.open(effectiveUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const handleDownload = () => {
    if (!effectiveUrl) return
    const a = document.createElement('a')
    a.href = effectiveUrl
    a.download =
      fileName ||
      (isDocx
        ? 'cv-document.docx'
        : isImage
          ? `cv-image.${lowerName.split('.').pop() || 'png'}`
          : 'cv-document.pdf')
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-slate-950/70 p-3 sm:p-6 backdrop-blur-sm animate-in fade-in duration-200`}
      onClick={onClose}
    >
      <div
        className="relative flex h-[92vh] w-full max-w-5xl flex-col rounded-2xl bg-white dark:bg-[#0B0F17] shadow-2xl overflow-hidden ring-1 ring-slate-900/10 dark:ring-[#222E42]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 dark:border-[#222E42] bg-slate-50/90 dark:bg-[#131926] px-5 py-3 backdrop-blur">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold shadow-xs ${
                isDocx
                  ? 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 ring-1 ring-blue-200/50 dark:ring-blue-800/40'
                  : isImage
                    ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200/50 dark:ring-emerald-800/40'
                    : 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 ring-1 ring-rose-200/50 dark:ring-rose-800/40'
              }`}
            >
              {extTag}
            </span>
            <div className="min-w-0">
              <h3
                className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100"
                title={fileName}
              >
                {fileName || 'Tài liệu CV'}
              </h3>
              {fileSize && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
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
              disabled={!effectiveUrl}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2E3C54] bg-white dark:bg-[#1C2638] text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50 dark:hover:bg-[#253248] hover:text-slate-900 dark:hover:text-white transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Mở trong tab mới"
              aria-label="Mở trong tab mới"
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
                  d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={!effectiveUrl}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2E3C54] bg-white dark:bg-[#1C2638] text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50 dark:hover:bg-[#253248] hover:text-slate-900 dark:hover:text-white transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Tải xuống"
              aria-label="Tải xuống"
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
            </button>

            <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-[#222E42]" />

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-[#222E42] hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
              title="Đóng"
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
        <div className="relative flex-1 bg-slate-100 dark:bg-[#0E1522] overflow-hidden">
          {fetchError ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {fetchError}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Không thể tải nội dung tệp. Vui lòng kiểm tra quyền truy cập hoặc thử lại.
              </p>
            </div>
          ) : !effectiveUrl && !isLoading ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Không tìm thấy đường dẫn tệp
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tệp CV này chưa có đường dẫn hợp lệ trên hệ thống.
              </p>
            </div>
          ) : isDocx ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center bg-slate-50 dark:bg-[#0E1522]">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-300 shadow-xs ring-4 ring-blue-50 dark:ring-blue-900/30">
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
              <h4 className="max-w-md truncate text-base font-bold text-slate-900 dark:text-white">
                {fileName || 'Tài liệu Word (DOCX)'}
              </h4>
              <p className="mt-2 max-w-md text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Không hỗ trợ xem trực tiếp tệp Word (.docx). Vui lòng tải về để mở.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-700 active:scale-95 transition cursor-pointer"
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
                  Tải tệp DOCX
                </button>
                <button
                  type="button"
                  onClick={handleOpenInNewTab}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2E3C54] bg-white dark:bg-[#1C2638] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50 dark:hover:bg-[#253248] transition cursor-pointer"
                >
                  Mở liên kết
                </button>
              </div>
            </div>
          ) : isImage ? (
            <div className="relative flex h-full w-full items-center justify-center overflow-auto p-4 bg-slate-900/60 backdrop-blur-xs">
              {isLoading && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-950/70">
                  <svg
                    className="h-8 w-8 animate-spin text-emerald-400"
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
                  <p className="text-xs font-medium text-slate-300">
                    Đang tải ảnh CV...
                  </p>
                </div>
              )}
              {effectiveUrl && (
                <img
                  src={effectiveUrl}
                  alt={fileName || 'Ảnh CV'}
                  onLoad={() => setIsLoading(false)}
                  className="max-h-full max-w-full object-contain rounded-lg shadow-2xl transition duration-200"
                />
              )}
            </div>
          ) : !useIframeFallback && highlightTerms.length > 0 && (fileBlob || effectiveUrl) ? (
            <Suspense
              fallback={
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-[#0E1522]">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Đang tải trình xem PDF…
                  </p>
                </div>
              }
            >
              <PdfHighlightViewer
                fileUrl={effectiveUrl || ''}
                fileBlob={fileBlob}
                fileName={fileName || 'cv-document.pdf'}
                highlightTerms={highlightTerms}
                onFallbackToIframe={() => setUseIframeFallback(true)}
              />
            </Suspense>
          ) : (
            <>
              {isLoading && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-[#0E1522]">
                  <svg
                    className="h-8 w-8 animate-spin text-emerald-600 dark:text-emerald-400"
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
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Đang tải tài liệu PDF...
                  </p>
                </div>
              )}
              {effectiveUrl && (
                <iframe
                  src={
                    effectiveUrl.includes('#')
                      ? effectiveUrl
                      : `${effectiveUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`
                  }
                  title={fileName}
                  onLoad={() => setIsLoading(false)}
                  className="h-full w-full border-0 bg-slate-100 dark:bg-[#0E1522]"
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

