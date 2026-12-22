// Modal so sánh chi tiết độ khớp giữa JD và CV theo từng cặp vector.
import { Fragment, useEffect, useMemo, useState, type FC } from 'react'
import { type CVDetail, type JdCvMatchPairKey } from '@/domain/models/CV'
import {
  computePairHighlights,
  type TextSegment,
} from '../utils/jdCvMatchHighlight'

export const JD_MATCH_PAIR_LABELS: Record<JdCvMatchPairKey, string> = {
  description_profile: 'Mô tả JD ↔ Hồ sơ tổng quan',
  skills_skills: 'Kỹ năng yêu cầu ↔ Kỹ năng CV',
  requirements_experience: 'Yêu cầu JD ↔ Kinh nghiệm nổi bật nhất',
  requirements_project: 'Yêu cầu JD ↔ Dự án nổi bật nhất',
}

export interface JdCvMatchModalProps {
  cv: CVDetail | null
  isOpen: boolean
  onClose: () => void
  sessionTitle?: string | null
  onOpenCvDetail?: (cv: CVDetail) => void
}

const HighlightedText: FC<{
  segments: TextSegment[]
  highlightEnabled: boolean
  fallback: string
}> = ({ segments, highlightEnabled, fallback }) => {
  if (segments.length === 0) return <>{fallback}</>
  return (
    <>
      {segments.map((seg, idx) =>
        highlightEnabled && seg.matched ? (
          <mark
            key={idx}
            className="rounded bg-emerald-200/75 px-1 py-0.5 font-semibold text-emerald-950 dark:bg-emerald-500/30 dark:text-emerald-100"
          >
            {seg.text}
          </mark>
        ) : (
          <Fragment key={idx}>{seg.text}</Fragment>
        ),
      )}
    </>
  )
}

export const JdCvMatchModal: FC<JdCvMatchModalProps> = ({
  cv,
  isOpen,
  onClose,
  sessionTitle,
  onOpenCvDetail,
}) => {
  const [highlightEnabled, setHighlightEnabled] = useState(true)
  const [expandedPairs, setExpandedPairs] = useState<Set<string>>(
    () => new Set(),
  )

  useEffect(() => {
    setExpandedPairs(new Set())
  }, [cv?.id, isOpen])

  const togglePair = (pair: string) => {
    setExpandedPairs((prev) => {
      const next = new Set(prev)
      if (next.has(pair)) next.delete(pair)
      else next.add(pair)
      return next
    })
  }

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const pairs = cv?.jd_match?.pairs || []
  const highlightsByPair = useMemo(
    () =>
      pairs.map((item) =>
        computePairHighlights(item.jd_content, item.cv_content),
      ),
    [pairs],
  )

  if (!isOpen || !cv) return null

  const candidateName =
    cv.candidate?.full_name?.trim() || cv.title || 'Ứng viên'
  const candidateEmail = cv.candidate?.email?.trim()
  const match = cv.jd_match ?? null
  const scoreDisplay =
    match?.score !== null && match?.score !== undefined
      ? match.aggregate === 'sum'
        ? match.score.toFixed(2)
        : `${(match.score * 100).toFixed(1)}%`
      : '—'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="jd-cv-match-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#222E42] dark:bg-[#131926]"
      >
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-[#1E2638]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="jd-cv-match-modal-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                So sánh độ khớp JD ↔ CV
              </h2>
              {match && (
                <span className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 tabular-nums dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {scoreDisplay} · {match.aggregate === 'sum' ? 'Tổng' : 'Trung bình'}{' '}
                  ({match.pair_count}/4 cặp)
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
              {candidateName}
              {candidateEmail ? ` · ${candidateEmail}` : ''}
              {sessionTitle ? ` · ${sessionTitle}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {pairs.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const allExpanded = pairs.every((p) =>
                      expandedPairs.has(p.pair),
                    )
                    setExpandedPairs(
                      allExpanded
                        ? new Set()
                        : new Set(pairs.map((p) => p.pair)),
                    )
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-300 dark:hover:bg-[#1C2538] transition cursor-pointer"
                >
                  {pairs.every((p) => expandedPairs.has(p.pair))
                    ? 'Thu gọn tất cả'
                    : 'Mở rộng tất cả'}
                </button>
                <button
                  type="button"
                  aria-pressed={highlightEnabled}
                  onClick={() => setHighlightEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    highlightEnabled
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 rounded-xs ${
                      highlightEnabled
                        ? 'bg-emerald-400 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  />
                  Bôi màu trùng khớp
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1E2638] dark:hover:text-slate-200 transition cursor-pointer"
            >
              ✕
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 p-6 dark:bg-[#0B0F17]">
          {!match || pairs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-400">
              Chưa có dữ liệu đối chiếu vector JD–CV cho hồ sơ này.
            </div>
          ) : (
            pairs.map((item, idx) => {
              const simPct =
                item.similarity !== null && item.similarity !== undefined
                  ? Math.max(0, Math.min(100, item.similarity * 100))
                  : null
              const highlight = highlightsByPair[idx] ?? {
                jdSegments: [],
                cvSegments: [],
                matchedTerms: [],
              }
              const visibleTerms = highlight.matchedTerms.slice(0, 10)
              const extraTermCount =
                highlight.matchedTerms.length - visibleTerms.length

              const isExpanded = expandedPairs.has(item.pair)

              return (
                <section
                  key={item.pair}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-[#222E42] dark:bg-[#131926]"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => togglePair(item.pair)}
                    className="w-full space-y-2.5 text-left cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-800 group-hover:text-emerald-700 dark:text-slate-100 dark:group-hover:text-emerald-400 transition-colors">
                        {JD_MATCH_PAIR_LABELS[item.pair] || item.pair}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                          {simPct !== null ? `${simPct.toFixed(1)}%` : 'Thiếu vector'}
                        </span>
                        <svg
                          className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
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
                      </div>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-[#1C2638]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          simPct === null
                            ? 'bg-slate-300 dark:bg-slate-700'
                            : simPct >= 70
                              ? 'bg-emerald-500'
                              : simPct >= 50
                                ? 'bg-amber-500'
                                : 'bg-slate-400'
                        }`}
                        style={{ width: `${simPct ?? 0}%` }}
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 dark:border-[#1E2638]">
                      {item.jd_content && item.cv_content && (
                        highlight.matchedTerms.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                              Trùng khớp ({highlight.matchedTerms.length}):
                            </span>
                            {visibleTerms.map((term) => (
                              <span
                                key={term}
                                className="rounded-md border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200"
                              >
                                {term}
                              </span>
                            ))}
                            {extraTermCount > 0 && (
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                +{extraTermCount}
                              </span>
                            )}
                          </div>
                        ) : (
                          simPct !== null && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Không có từ khóa trùng nguyên văn — khớp theo ngữ nghĩa vector.
                            </p>
                          )
                        )
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 dark:border-[#222E42] dark:bg-[#0E1522]">
                          <div className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            JD đã đối chiếu
                          </div>
                          <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            <HighlightedText
                              segments={highlight.jdSegments}
                              highlightEnabled={highlightEnabled}
                              fallback="Không có dữ liệu"
                            />
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 dark:border-[#222E42] dark:bg-[#0E1522]">
                          <div className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            CV đã đối chiếu
                          </div>
                          <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            <HighlightedText
                              segments={highlight.cvSegments}
                              highlightEnabled={highlightEnabled}
                              fallback="Không có dữ liệu"
                            />
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              )
            })
          )}
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-white px-6 py-3.5 dark:border-[#1E2638] dark:bg-[#131926]">
          {onOpenCvDetail && (
            <button
              type="button"
              onClick={() => onOpenCvDetail(cv)}
              className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 transition cursor-pointer"
            >
              Xem hồ sơ đầy đủ
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#222E42] dark:bg-[#131926] dark:text-slate-200 dark:hover:bg-[#1C2538] transition cursor-pointer"
          >
            Đóng
          </button>
        </footer>
      </div>
    </div>
  )
}
