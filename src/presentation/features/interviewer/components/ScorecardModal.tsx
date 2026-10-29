import { useState, useEffect } from 'react'

export interface InterviewCandidate {
  id: string
  candidateName: string
  email: string
  phone: string
  position: string
  interviewDate: string
  interviewTime: string
  interviewType: 'Online Google Meet' | 'Trực tiếp tại văn phòng'
  status: 'pending_evaluation' | 'evaluated' | 'upcoming'
  score?: number
  strengths?: string
  weaknesses?: string
  notes?: string
  recommendation?: 'PASS' | 'FAIL' | 'RE_INTERVIEW'
}

interface ScorecardModalProps {
  isOpen: boolean
  candidate: InterviewCandidate | null
  onClose: () => void
  onSubmitScorecard: (
    candidateId: string,
    scorecardData: {
      score: number
      strengths: string
      weaknesses: string
      notes: string
      recommendation: 'PASS' | 'FAIL' | 'RE_INTERVIEW'
    },
  ) => void
}

export default function ScorecardModal({
  isOpen,
  candidate,
  onClose,
  onSubmitScorecard,
}: ScorecardModalProps) {
  const [score, setScore] = useState<number>(8)
  const [strengths, setStrengths] = useState('')
  const [weaknesses, setWeaknesses] = useState('')
  const [notes, setNotes] = useState('')
  const [recommendation, setRecommendation] = useState<
    'PASS' | 'FAIL' | 'RE_INTERVIEW'
  >('PASS')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (candidate) {
      setScore(candidate.score ?? 8)
      setStrengths(candidate.strengths ?? '')
      setWeaknesses(candidate.weaknesses ?? '')
      setNotes(candidate.notes ?? '')
      setRecommendation(candidate.recommendation ?? 'PASS')
      setErrorMsg(null)
    }
  }, [candidate, isOpen])

  if (!isOpen || !candidate) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!strengths.trim()) {
      setErrorMsg('Vui lòng nhập nhận xét về điểm mạnh của ứng viên')
      return
    }
    if (!weaknesses.trim()) {
      setErrorMsg('Vui lòng nhập nhận xét về điểm cần cải thiện của ứng viên')
      return
    }

    onSubmitScorecard(candidate.id, {
      score,
      strengths: strengths.trim(),
      weaknesses: weaknesses.trim(),
      notes: notes.trim(),
      recommendation,
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden my-6 transform transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Phiếu đánh giá phỏng vấn (Scorecard)
              </h2>
              <p className="text-xs text-stone-300">
                Ứng viên:{' '}
                <span className="font-semibold text-white">
                  {candidate.candidateName}
                </span>{' '}
                ({candidate.position})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 transition"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-stone-800"
        >
          {errorMsg && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-center gap-2">
              <svg
                className="w-4 h-4 shrink-0 text-rose-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Candidate Quick Info */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-stone-50 rounded-xl border border-stone-200/80 text-xs text-stone-600">
            <div>
              <span className="block text-stone-400">Thời gian:</span>
              <span className="font-semibold text-stone-800">
                {candidate.interviewTime} - {candidate.interviewDate}
              </span>
            </div>
            <div>
              <span className="block text-stone-400">Hình thức:</span>
              <span className="font-semibold text-stone-800">
                {candidate.interviewType}
              </span>
            </div>
            <div>
              <span className="block text-stone-400">Liên hệ:</span>
              <span className="font-semibold text-stone-800">
                {candidate.email}
              </span>
            </div>
          </div>

          {/* Technical Score Slider / Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                Điểm đánh giá chuyên môn kỹ thuật (Thang điểm 10) *
              </label>
              <span className="text-sm font-extrabold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                {score} / 10
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              value={score}
              onChange={(e) => setScore(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer h-2 bg-stone-200 rounded-lg"
            />
            <div className="flex justify-between text-[10px] text-stone-400 px-1 mt-1 font-mono">
              <span>1 - Không đạt</span>
              <span>5 - Trung bình</span>
              <span>8 - Tốt</span>
              <span>10 - Xuất sắc</span>
            </div>
          </div>

          {/* Recommendation Options */}
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">
              Kết luận đề xuất *
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setRecommendation('PASS')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  recommendation === 'PASS'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-emerald-300 hover:bg-emerald-50/40'
                }`}
              >
                <span>✓ Đồng ý tuyển (PASS)</span>
              </button>
              <button
                type="button"
                onClick={() => setRecommendation('RE_INTERVIEW')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  recommendation === 'RE_INTERVIEW'
                    ? 'bg-amber-500 text-stone-950 border-amber-500 shadow-sm'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-amber-300 hover:bg-amber-50/40'
                }`}
              >
                <span>↺ Phỏng vấn vòng 2</span>
              </button>
              <button
                type="button"
                onClick={() => setRecommendation('FAIL')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  recommendation === 'FAIL'
                    ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-rose-300 hover:bg-rose-50/40'
                }`}
              >
                <span>✗ Không phù hợp (FAIL)</span>
              </button>
            </div>
          </div>

          {/* Strengths */}
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Điểm mạnh & Điểm nổi bật *
            </label>
            <textarea
              rows={3}
              value={strengths}
              onChange={(e) => setStrengths(e.target.value)}
              placeholder="VD: Nắm chắc kiến thức nền tảng về Clean Architecture, tư duy giải thuật tốt, có kinh nghiệm thực tế về tối ưu hiệu năng cơ sở dữ liệu..."
              className="w-full rounded-xl border border-stone-200 p-3 text-xs sm:text-sm focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-200 placeholder:text-stone-400"
            />
          </div>

          {/* Weaknesses */}
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Điểm cần cải thiện & Thiếu sót *
            </label>
            <textarea
              rows={3}
              value={weaknesses}
              onChange={(e) => setWeaknesses(e.target.value)}
              placeholder="VD: Tiếng Anh giao tiếp chuyên ngành còn hơi ngập ngừng, chưa có nhiều kinh nghiệm trực tiếp với Kubernetes..."
              className="w-full rounded-xl border border-stone-200 p-3 text-xs sm:text-sm focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-200 placeholder:text-stone-400"
            />
          </div>

          {/* Notes / Advice */}
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
              Ghi chú thêm & Đề xuất cấp bậc (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="VD: Đề xuất mức Senior 1 hoặc Mid-level cộng phụ cấp..."
              className="w-full rounded-xl border border-stone-200 p-3 text-xs sm:text-sm focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-200 placeholder:text-stone-400"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-stone-800 transition active:scale-[0.98]"
            >
              Lưu phiếu đánh giá
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
