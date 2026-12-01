import { useEffect, useState, type FC } from 'react'
import { type CVDetail, type CvFile } from '@/domain/models/CV'
import { useRepository } from '@/di/RepositoriesProvider'
import { toast } from 'sonner'

interface CvOcrReviewModalProps {
  cv: CVDetail | null
  file?: CvFile | null
  isOpen: boolean
  onClose: () => void
  onSuccess: (updatedResult?: any) => void
}

export const CvOcrReviewModal: FC<CvOcrReviewModalProps> = ({
  cv,
  file: propFile,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { cvRepository } = useRepository()

  // Find target CV file
  const activeFile: CvFile | null =
    propFile ||
    cv?.files?.find((f) => f.is_primary) ||
    cv?.files?.[0] ||
    null

  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [extractedText, setExtractedText] = useState('')
  const [originalText, setOriginalText] = useState('')
  const [report, setReport] = useState<Record<string, any>>({})
  const [zoomLevel, setZoomLevel] = useState(100)
  const [fileBlobUrl, setFileBlobUrl] = useState<string | null>(null)
  const [isFileLoading, setIsFileLoading] = useState(false)
  const [fileLoadError, setFileLoadError] = useState<string | null>(null)

  // Fetch file blob securely via backend proxy on open
  useEffect(() => {
    let isMounted = true
    let createdUrl: string | null = null

    if (!isOpen || !cv?.id) {
      if (fileBlobUrl) {
        URL.revokeObjectURL(fileBlobUrl)
        setFileBlobUrl(null)
      }
      setIsFileLoading(false)
      setFileLoadError(null)
      return
    }

    setIsFileLoading(true)
    setFileLoadError(null)

    cvRepository
      .downloadCvFile(cv.id)
      .then((blob) => {
        if (!isMounted) return
        createdUrl = URL.createObjectURL(blob)
        setFileBlobUrl(createdUrl)
        setIsFileLoading(false)
      })
      .catch(async (err) => {
        if (!isMounted) return
        console.error('Could not download CV file for review:', err)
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
            // ignore
          }
        }
        setFileLoadError(msg)
        setIsFileLoading(false)
      })

    return () => {
      isMounted = false
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [isOpen, cv?.id, cvRepository])

  // Fetch extraction status on open
  useEffect(() => {
    if (!isOpen || !activeFile) {
      setExtractedText('')
      setOriginalText('')
      setReport({})
      setZoomLevel(100)
      return
    }

    // Default to whatever text is currently cached on the file
    const initialText = activeFile.extracted_text || ''
    setExtractedText(initialText)
    setOriginalText(initialText)

    let isMounted = true
    setIsLoading(true)

    cvRepository
      .getExtractionStatus(activeFile.id)
      .then((res) => {
        if (!isMounted) return
        const textFromApi = res.extracted_text || initialText
        setExtractedText(textFromApi)
        setOriginalText(textFromApi)
        setReport(res.report || {})
      })
      .catch((err) => {
        if (!isMounted) return
        // If file not yet queued or standalone, keep initial
        console.warn('Could not fetch extraction status:', err)
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [isOpen, activeFile?.id, cvRepository])

  if (!isOpen || !cv || !activeFile) return null

  const effectiveFileUrl = fileBlobUrl
  const isImage =
    activeFile.file_type?.toLowerCase().includes('png') ||
    activeFile.file_type?.toLowerCase().includes('jpg') ||
    activeFile.file_type?.toLowerCase().includes('jpeg') ||
    activeFile.file_type?.toLowerCase().includes('webp') ||
    /\.(png|jpe?g|webp)$/i.test(activeFile.file_name)

  const candidateName =
    cv.candidate?.full_name?.trim() || cv.title || 'Ứng viên'

  const handleConfirm = async () => {
    if (!extractedText.trim()) {
      toast.error('Văn bản không được để trống!')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await cvRepository.confirmExtraction(
        activeFile.id,
        extractedText.trim(),
      )
      toast.success(
        'Đã xác nhận văn bản OCR! Hệ thống đang tiếp tục bóc tách dữ liệu hồ sơ.',
      )
      onSuccess(res)
      onClose()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể xác nhận văn bản OCR. Vui lòng thử lại!',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReset = () => {
    setExtractedText(originalText)
    toast.info('Đã khôi phục văn bản ban đầu do AI đọc.')
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/70 dark:bg-black/80 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-7xl h-[94vh] rounded-3xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] shadow-2xl overflow-hidden animate-zoomIn text-slate-800 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── HEADER ── */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2638] bg-slate-50/80 dark:bg-[#131926] px-6 py-3.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold">
              🔍
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  Rà soát &amp; Duyệt văn bản OCR: {candidateName}
                </h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  Cần kiểm tra
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Tệp nguồn: <code className="font-mono text-slate-700 dark:text-slate-300">{activeFile.file_name}</code>
                {report.engine && (
                  <span className="ml-2 italic text-slate-400">
                    · Mô hình: {report.engine}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {effectiveFileUrl && (
              <button
                type="button"
                onClick={() =>
                  window.open(effectiveFileUrl, '_blank', 'noopener,noreferrer')
                }
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#1C2638] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#253248] transition cursor-pointer"
                title="Mở file gốc trong tab mới để đối chiếu toàn màn hình"
              >
                Mở tệp gốc ↗
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#1C2638] text-slate-500 hover:text-slate-800 dark:hover:text-white transition cursor-pointer"
              title="Đóng"
            >
              ✕
            </button>
          </div>
        </div>

        {/* ── SPLIT CONTENT (50% LEFT / 50% RIGHT) ── */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 min-h-0 overflow-hidden divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-[#1E2638]">
          {/* NỬA BÊN TRÁI: ẢNH HOẶC TỆP CV GỐC */}
          <div className="flex flex-col min-h-0 h-full bg-slate-100/60 dark:bg-[#0A0E17]">
            {/* Toolbar thu phóng ảnh */}
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-[#1E2638] bg-white/70 dark:bg-[#131926]/70 px-4 py-2 backdrop-blur-xs shrink-0">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Ảnh / Bản scan CV gốc
              </span>

              {isImage && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(50, z - 25))}
                    className="px-2 py-1 rounded-md text-xs font-semibold bg-white dark:bg-[#1C2638] border border-slate-200 dark:border-[#2E3C54] hover:bg-slate-50 dark:hover:bg-[#253248] text-slate-700 dark:text-slate-200 cursor-pointer"
                    title="Thu nhỏ"
                  >
                    -
                  </button>
                  <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-300 min-w-[45px] text-center">
                    {zoomLevel}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(250, z + 25))}
                    className="px-2 py-1 rounded-md text-xs font-semibold bg-white dark:bg-[#1C2638] border border-slate-200 dark:border-[#2E3C54] hover:bg-slate-50 dark:hover:bg-[#253248] text-slate-700 dark:text-slate-200 cursor-pointer"
                    title="Phóng to"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomLevel(100)}
                    className="ml-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-[#1C2638] border border-slate-200 dark:border-[#2E3C54] hover:bg-slate-50 dark:hover:bg-[#253248] text-slate-500 dark:text-slate-400 cursor-pointer"
                    title="Đặt lại kích thước chuẩn"
                  >
                    100%
                  </button>
                </div>
              )}
            </div>

            {/* Viewer Area */}
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center relative">
              {isFileLoading ? (
                <div className="flex flex-col items-center justify-center p-8 text-center gap-3">
                  <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Đang tải tài liệu CV an toàn từ máy chủ...
                  </p>
                </div>
              ) : fileLoadError ? (
                <div className="flex flex-col items-center justify-center p-8 text-center gap-2">
                  <span className="text-rose-500 text-xs font-medium">
                    {fileLoadError}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsFileLoading(true)
                      setFileLoadError(null)
                      cvRepository
                        .downloadCvFile(cv.id)
                        .then((blob) => {
                          const url = URL.createObjectURL(blob)
                          setFileBlobUrl(url)
                          setIsFileLoading(false)
                        })
                        .catch(() => {
                          setFileLoadError('Không thể tải tệp CV từ máy chủ.')
                          setIsFileLoading(false)
                        })
                    }}
                    className="px-3 py-1 text-xs rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition"
                  >
                    Thử lại
                  </button>
                </div>
              ) : effectiveFileUrl ? (
                isImage ? (
                  <div className="transition-transform duration-150 origin-top flex items-center justify-center max-w-full">
                    <img
                      src={effectiveFileUrl}
                      alt={`CV gốc của ${candidateName}`}
                      style={{ width: `${zoomLevel}%`, maxWidth: 'none' }}
                      className="rounded-xl shadow-lg border border-slate-200 dark:border-[#222E42] object-contain transition-all"
                    />
                  </div>
                ) : (
                  <iframe
                    src={`${effectiveFileUrl}#toolbar=0&navpanes=0&scrollbar=1&view=FitH`}
                    className="w-full h-full min-h-[480px] rounded-xl border border-slate-200 dark:border-[#222E42] bg-white"
                    title={`CV gốc ${activeFile.file_name}`}
                  />
                )
              ) : (
                <div className="text-center p-8 text-slate-400 text-xs">
                  Không tìm thấy đường dẫn tệp CV.
                </div>
              )}
            </div>
          </div>

          {/* NỬA BÊN PHẢI: KHUNG TEXTAREA VĂN BẢN OCR */}
          <div className="flex flex-col min-h-0 h-full bg-white dark:bg-[#0E1522]">
            {/* Toolbar Text Editor */}
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-[#1E2638] bg-slate-50/70 dark:bg-[#131926]/70 px-4 py-2 shrink-0">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Văn bản AI nhận diện (OCR)
              </span>

              <div className="flex items-center gap-3">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {extractedText.length.toLocaleString()} ký tự
                </span>
                {originalText && extractedText !== originalText && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Khôi phục gốc
                  </button>
                )}
              </div>
            </div>

            {/* Hướng dẫn rà soát nhanh */}
            <div className="bg-amber-50/70 dark:bg-amber-950/20 border-b border-amber-200/60 dark:border-amber-900/40 px-4 py-2.5 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed flex items-start gap-2 shrink-0">
              <span className="text-amber-600 dark:text-amber-400 font-bold shrink-0 mt-0.5">
                💡 Hướng dẫn:
              </span>
              <span>
                Kiểm tra và sửa lại các thông tin trọng yếu nếu bị AI đọc nhầm (Họ tên, SĐT, Email, Tên công ty/trường học).
                Khi bấm <strong>"Xác nhận &amp; Hoàn tất"</strong>, hệ thống sẽ gửi văn bản này tới Gemini để tự động cập nhật lại hồ sơ ứng viên.
              </span>
            </div>

            {/* Textarea Area */}
            <div className="flex-1 min-h-0 p-4 flex flex-col">
              {isLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs">Đang tải văn bản OCR...</span>
                </div>
              ) : (
                <textarea
                  id="cv-ocr-extracted-text"
                  aria-label="Văn bản trích xuất OCR"
                  value={extractedText}
                  onChange={(e) => setExtractedText(e.target.value)}
                  placeholder="Văn bản trích xuất sẽ hiển thị tại đây..."
                  disabled={isSubmitting}
                  className="w-full flex-1 p-3.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50/50 dark:bg-[#131926] text-slate-800 dark:text-slate-100 text-xs leading-relaxed font-sans focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none overflow-y-auto"
                />
              )}
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-between border-t border-slate-200 dark:border-[#1E2638] bg-slate-50/80 dark:bg-[#131926] px-6 py-3.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-[#1E2638] transition cursor-pointer"
              >
                Hủy bỏ
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={isSubmitting || isLoading || !extractedText.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Đang xử lý bóc tách...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      Xác nhận &amp; Hoàn tất bóc tách
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

