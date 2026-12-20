import { useEffect, useMemo, useRef, useState, type FC } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {
  applyPdfTextLayerHighlights,
  clearPdfTextLayerHighlights,
  updateActivePdfHighlightTerm,
} from '../utils/pdfTextHighlight'
import './pdfHighlightViewer.css'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

export interface PdfHighlightViewerProps {
  fileUrl: string
  fileBlob?: Blob | null
  fileName: string
  highlightTerms?: string[]
  onFallbackToIframe?: () => void
  /** Ẩn toolbar (zoom/highlight) — điều khiển zoom từ panel cha */
  hideToolbar?: boolean
  scale?: number
  onScaleChange?: (scale: number) => void
}

export const PdfHighlightViewer: FC<PdfHighlightViewerProps> = ({
  fileUrl,
  fileBlob,
  highlightTerms = [],
  onFallbackToIframe,
  hideToolbar = false,
  scale: scaleProp,
  onScaleChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const pagesHostRef = useRef<HTMLDivElement | null>(null)
  const textLayerRefs = useRef<HTMLDivElement[]>([])

  const [numPages, setNumPages] = useState(0)
  const [internalScale, setInternalScale] = useState(1.35)
  const scale = scaleProp ?? internalScale
  const setScale = (next: number | ((prev: number) => number)) => {
    const resolved =
      typeof next === 'function' ? next(scaleProp ?? internalScale) : next
    if (onScaleChange) onScaleChange(resolved)
    else setInternalScale(resolved)
  }
  const [loadingPdf, setLoadingPdf] = useState(true)
  const [pdfError, setPdfError] = useState<string | null>(null)
  const [highlightEnabled, setHighlightEnabled] = useState(
    highlightTerms.length > 0,
  )
  const [activeTerm, setActiveTerm] = useState<string | null>(null)
  const [countsByTerm, setCountsByTerm] = useState<Record<string, number>>({})
  const [totalMatches, setTotalMatches] = useState(0)

  const uniqueTerms = useMemo(() => {
    const seen = new Set<string>()
    const out: string[] = []
    for (const raw of highlightTerms) {
      const cleaned = raw.trim()
      const key = cleaned.toLowerCase()
      if (!cleaned || seen.has(key)) continue
      seen.add(key)
      out.push(cleaned)
    }
    return out
  }, [highlightTerms])

  // Keep highlight enabled automatically when terms are provided
  useEffect(() => {
    if (uniqueTerms.length > 0) {
      setHighlightEnabled(true)
    }
  }, [uniqueTerms.length])

  // Render PDF pages & TextLayers
  useEffect(() => {
    let cancelled = false
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null
    let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null
    const activeRenderTasks: Array<{ cancel: () => void }> = []
    const activeTextLayers: pdfjsLib.TextLayer[] = []

    const renderPdf = async () => {
      const host = pagesHostRef.current
      if (!host) return

      setLoadingPdf(true)
      setPdfError(null)
      host.innerHTML = ''
      textLayerRefs.current = []

      try {
        if (fileBlob) {
          const buffer = await fileBlob.arrayBuffer()
          if (cancelled) return
          loadingTask = pdfjsLib.getDocument({ data: buffer })
        } else if (fileUrl) {
          loadingTask = pdfjsLib.getDocument({ url: fileUrl })
        } else {
          setLoadingPdf(false)
          return
        }

        pdfDoc = await loadingTask.promise
        if (cancelled) {
          await pdfDoc.cleanup()
          return
        }

        setNumPages(pdfDoc.numPages)
        const dpr = Math.min(window.devicePixelRatio || 1, 2)

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          if (cancelled) break
          const page = await pdfDoc.getPage(pageNum)
          if (cancelled) break

          const viewport = page.getViewport({ scale })

          const pageWrapper = document.createElement('div')
          pageWrapper.className = 'cv-pdf-page'
          pageWrapper.setAttribute('data-page-number', String(pageNum))
          pageWrapper.style.width = `${Math.floor(viewport.width)}px`
          pageWrapper.style.height = `${Math.floor(viewport.height)}px`
          pageWrapper.style.setProperty('--scale-factor', String(scale))
          pageWrapper.style.setProperty('--total-scale-factor', String(scale))

          const canvas = document.createElement('canvas')
          canvas.width = Math.floor(viewport.width * dpr)
          canvas.height = Math.floor(viewport.height * dpr)
          canvas.style.width = `${Math.floor(viewport.width)}px`
          canvas.style.height = `${Math.floor(viewport.height)}px`
          pageWrapper.appendChild(canvas)

          const textLayerDiv = document.createElement('div')
          textLayerDiv.className = 'textLayer'
          pageWrapper.appendChild(textLayerDiv)
          textLayerRefs.current.push(textLayerDiv)

          host.appendChild(pageWrapper)

          const ctx = canvas.getContext('2d')
          if (ctx) {
            const renderTask = page.render({
              canvas,
              canvasContext: ctx,
              viewport,
              transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
            })
            activeRenderTasks.push(renderTask)
            await renderTask.promise
          }

          if (cancelled) break
          const textContent = await page.getTextContent()
          if (cancelled) break

          const textLayer = new pdfjsLib.TextLayer({
            textContentSource: textContent,
            container: textLayerDiv,
            viewport,
          })
          activeTextLayers.push(textLayer)
          await textLayer.render()
        }

        if (!cancelled) {
          // Apply initial highlights once all text layers are rendered
          if (highlightEnabled && uniqueTerms.length > 0) {
            const combinedCounts: Record<string, number> = {}
            for (const t of uniqueTerms) combinedCounts[t] = 0
            let combinedTotal = 0
            for (const layerEl of textLayerRefs.current) {
              const summary = applyPdfTextLayerHighlights(
                layerEl,
                uniqueTerms,
                activeTerm,
              )
              combinedTotal += summary.totalMatches
              for (const [k, v] of Object.entries(summary.countsByTerm)) {
                combinedCounts[k] = (combinedCounts[k] || 0) + v
              }
            }
            setCountsByTerm(combinedCounts)
            setTotalMatches(combinedTotal)
          } else {
            setCountsByTerm({})
            setTotalMatches(0)
          }
          setLoadingPdf(false)
        }
      } catch (err: any) {
        if (cancelled) return
        // Ignore intentional cancel errors
        if (err?.name === 'RenderingCancelledException') return
        setPdfError(
          err?.message || 'Không thể render PDF bằng trình xem bôi màu.',
        )
        setLoadingPdf(false)
      }
    }

    renderPdf()

    return () => {
      cancelled = true
      activeRenderTasks.forEach((t) => {
        try {
          t.cancel()
        } catch {
          // ignore
        }
      })
      activeTextLayers.forEach((tl) => {
        try {
          tl.cancel()
        } catch {
          // ignore
        }
      })
      if (loadingTask) {
        try {
          loadingTask.destroy()
        } catch {
          // ignore
        }
      }
      if (pdfDoc) {
        try {
          void pdfDoc.cleanup()
        } catch {
          // ignore
        }
      }
    }
    // Re-render canvas/textLayer only when file or zoom changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileBlob, fileUrl, scale])

  // Re-apply or clear highlights dynamically when toggle or terms change
  useEffect(() => {
    if (loadingPdf || textLayerRefs.current.length === 0) return

    if (!highlightEnabled || uniqueTerms.length === 0) {
      for (const layerEl of textLayerRefs.current) {
        clearPdfTextLayerHighlights(layerEl)
      }
      setCountsByTerm({})
      setTotalMatches(0)
      return
    }

    const combinedCounts: Record<string, number> = {}
    for (const t of uniqueTerms) combinedCounts[t] = 0
    let combinedTotal = 0
    for (const layerEl of textLayerRefs.current) {
      const summary = applyPdfTextLayerHighlights(
        layerEl,
        uniqueTerms,
        activeTerm,
      )
      combinedTotal += summary.totalMatches
      for (const [k, v] of Object.entries(summary.countsByTerm)) {
        combinedCounts[k] = (combinedCounts[k] || 0) + v
      }
    }
    setCountsByTerm(combinedCounts)
    setTotalMatches(combinedTotal)
  }, [highlightEnabled, uniqueTerms, loadingPdf, activeTerm])

  // Scroll to first match of clicked term
  const handleSelectTerm = (term: string) => {
    const next = activeTerm === term ? null : term
    setActiveTerm(next)
    if (!highlightEnabled) {
      setHighlightEnabled(true)
    }
    if (!next) return

    // Find first match across pages and scroll into view
    requestAnimationFrame(() => {
      for (const layerEl of textLayerRefs.current) {
        const first = updateActivePdfHighlightTerm(layerEl, next)
        if (first) {
          first.scrollIntoView({ behavior: 'smooth', block: 'center' })
          break
        }
      }
    })
  }

  if (pdfError) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {pdfError}
        </p>
        {onFallbackToIframe && (
          <button
            type="button"
            onClick={onFallbackToIframe}
            className="mt-3 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
          >
            Mở bằng trình xem mặc định
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="cv-pdf-viewer flex h-full min-h-0 flex-col">
      {!hideToolbar ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 dark:border-[#222E42] dark:bg-[#131926]">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {uniqueTerms.length > 0 ? (
              <>
                <button
                  type="button"
                  aria-pressed={highlightEnabled}
                  onClick={() => setHighlightEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    highlightEnabled
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-slate-200 bg-white text-slate-500 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 rounded-xs ${
                      highlightEnabled ? 'bg-emerald-400' : 'bg-slate-300'
                    }`}
                  />
                  Bôi màu trên CV ({totalMatches} vị trí)
                </button>
                {uniqueTerms.map((term) => {
                  const count = countsByTerm[term] ?? 0
                  const isActive = activeTerm === term
                  return (
                    <button
                      key={term}
                      type="button"
                      onClick={() => handleSelectTerm(term)}
                      title={
                        count > 0
                          ? `Nhấn để cuộn tới "${term}" (${count} lần)`
                          : `Không tìm thấy nguyên văn "${term}" trên trang PDF`
                      }
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                        isActive
                          ? 'border-amber-400 bg-amber-100 text-amber-900 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200'
                          : count > 0
                            ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-[#222E42] dark:bg-[#182234] dark:text-slate-500'
                      }`}
                    >
                      <span>{term}</span>
                      {highlightEnabled && (
                        <span className="text-[10px] opacity-75 tabular-nums">
                          {count}
                        </span>
                      )}
                    </button>
                  )
                })}
              </>
            ) : (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {numPages > 0 ? `${numPages} trang` : 'Đang tải…'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            {uniqueTerms.length > 0 && numPages > 0 && (
              <span className="mr-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {numPages} trang
              </span>
            )}
            <button
              type="button"
              onClick={() =>
                setScale((s) => Math.max(0.7, Number((s - 0.15).toFixed(2))))
              }
              aria-label="Thu nhỏ"
              className="h-7 w-7 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#222E42] dark:bg-[#1C2638] dark:text-slate-200 cursor-pointer"
            >
              −
            </button>
            <span className="min-w-[44px] text-center text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setScale((s) => Math.min(2.2, Number((s + 0.15).toFixed(2))))
              }
              aria-label="Phóng to"
              className="h-7 w-7 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#222E42] dark:bg-[#1C2638] dark:text-slate-200 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      ) : null}

      <div
        ref={containerRef}
        className="cv-pdf-scroll relative min-h-0 flex-1 overflow-auto"
      >
        {loadingPdf && (
          <div className="mb-3 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
            {uniqueTerms.length > 0
              ? 'Đang phân tích và bôi màu tệp PDF...'
              : 'Đang hiển thị tài liệu PDF...'}
          </div>
        )}
        <div ref={pagesHostRef} className="space-y-4" />
      </div>
    </div>
  )
}
