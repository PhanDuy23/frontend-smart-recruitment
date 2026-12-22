// Panel nhúng xem trực tiếp file CV bên trong giao diện chi tiết.
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { getCvFileQueryOptions } from '../cvFileCache'

export interface CVFileViewerPanelProps {
  active: boolean
  fileName: string
  fileUrl: string
  fileSize?: number | string
  cvId?: string
  className?: string
}

export function CVFileViewerPanel({
  active,
  fileName,
  fileUrl,
  fileSize: _fileSize,
  cvId,
  className = '',
}: CVFileViewerPanelProps) {
  const { cvRepository } = useRepository()
  const [frameLoaded, setFrameLoaded] = useState(false)
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const fileQuery = useQuery({
    ...getCvFileQueryOptions(cvId || '', cvRepository),
    enabled: active && Boolean(cvId),
  })

  const fileBlob = cvId ? (fileQuery.data ?? null) : null
  const blobType = fileBlob?.type || null

  useEffect(() => {
    if (!active || !fileBlob) {
      setBlobUrl(null)
      return
    }
    const createdUrl = URL.createObjectURL(fileBlob)
    setBlobUrl(createdUrl)
    setFrameLoaded(false)
    return () => {
      URL.revokeObjectURL(createdUrl)
    }
  }, [active, fileBlob])

  useEffect(() => {
    let activeRequest = true
    if (!active || !fileQuery.isError) {
      setFetchError(null)
      return
    }
    const err = fileQuery.error as any
    let msg =
      err?.response?.data?.detail ||
      err?.message ||
      'Không thể tải tệp CV từ máy chủ.'
    if (err?.response?.data instanceof Blob) {
      err.response.data
        .text()
        .then((text: string) => {
          if (!activeRequest) return
          try {
            const json = JSON.parse(text)
            if (json?.detail) msg = json.detail
          } catch {
            // ignore parse error
          }
          setFetchError(msg)
        })
        .catch(() => {
          if (activeRequest) setFetchError(msg)
        })
      return () => {
        activeRequest = false
      }
    }
    setFetchError(msg)
    return () => {
      activeRequest = false
    }
  }, [active, fileQuery.isError, fileQuery.error])

  if (!active) return null

  const isLoading = cvId
    ? fileQuery.isLoading || (Boolean(fileBlob) && !blobUrl)
    : false
  const isViewerLoading = isLoading || (!frameLoaded && !fetchError)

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

  const viewerActionBtnClass =
    'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 dark:border-[#2E3C54] bg-white/95 dark:bg-[#1C2638]/95 text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-[#253248] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed backdrop-blur-sm'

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
      className={`relative flex min-h-0 flex-col overflow-hidden ${className}`}
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          className="pointer-events-none absolute right-2 top-2 z-20 flex items-center gap-1"
          role="toolbar"
          aria-label="Thao tác xem CV"
        >
          <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-200/80 bg-white/90 p-1 shadow-md backdrop-blur-md dark:border-[#2E3C54]/90 dark:bg-[#131926]/90">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!effectiveUrl}
              className={viewerActionBtnClass}
              title="Tải xuống"
              aria-label="Tải xuống"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={handleOpenInNewTab}
              disabled={!effectiveUrl}
              className={viewerActionBtnClass}
              title="Mở trong tab mới"
              aria-label="Mở trong tab mới"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                />
              </svg>
            </button>
          </div>
        </div>
        {fetchError ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {fetchError}
            </p>
          </div>
        ) : !effectiveUrl && !isLoading ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Không tìm thấy đường dẫn tệp
            </p>
          </div>
        ) : isDocx ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center p-6 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Không hỗ trợ xem DOCX trực tiếp. Vui lòng tải về.
            </p>
            <button
              type="button"
              onClick={handleDownload}
              className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Tải tệp
            </button>
          </div>
        ) : isImage ? (
          <div className="relative flex h-full min-h-[240px] w-full items-center justify-center overflow-auto">
            {effectiveUrl ? (
              <img
                src={effectiveUrl}
                alt={fileName || 'Ảnh CV'}
                onLoad={() => setFrameLoaded(true)}
                className="max-h-full max-w-full object-contain"
              />
            ) : null}
          </div>
        ) : (
          <>
            {isViewerLoading ? (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 dark:bg-[#0B0F17]/80">
                <p className="text-xs text-slate-500">Đang tải PDF…</p>
              </div>
            ) : null}
            {effectiveUrl ? (
              <iframe
                src={
                  effectiveUrl.includes('#')
                    ? effectiveUrl
                    : `${effectiveUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`
                }
                title={fileName}
                onLoad={() => setFrameLoaded(true)}
                className="h-full min-h-[240px] w-full border-0"
              />
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
