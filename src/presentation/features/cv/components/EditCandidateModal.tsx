import { useEffect, useState, type FC, type FormEvent } from 'react'
import {
  type Candidate,
  type Gender,
  type PartialUpdateCandidatePayload,
} from '@/domain/models/CV'
import { useRepository } from '@/di/RepositoriesProvider'
import { toast } from 'sonner'

interface EditCandidateModalProps {
  isOpen: boolean
  candidate: Candidate | null
  onClose: () => void
  onSuccess: (updated: Candidate) => void
}

export const EditCandidateModal: FC<EditCandidateModalProps> = ({
  isOpen,
  candidate,
  onClose,
  onSuccess,
}) => {
  const { cvRepository } = useRepository()

  const [fullName, setFullName] = useState(candidate?.full_name || '')
  const [email, setEmail] = useState(candidate?.email || '')
  const [phoneNumber, setPhoneNumber] = useState(candidate?.phone_number || '')
  const [gender, setGender] = useState<Gender | ''>(
    candidate?.gender ? (candidate.gender.toLowerCase() as Gender) : '',
  )
  const [dob, setDob] = useState(
    candidate?.date_of_birth
      ? candidate.date_of_birth.slice(0, 10)
      : '',
  )
  const [address, setAddress] = useState(candidate?.address || '')
  const [linkedInUrl, setLinkedInUrl] = useState(candidate?.linked_in_url || '')
  const [githubUrl, setGithubUrl] = useState(candidate?.github_url || '')
  const [portfolioUrl, setPortfolioUrl] = useState(
    candidate?.portfolio_url || '',
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sync state whenever candidate prop changes
  useEffect(() => {
    if (!candidate) return
    setFullName(candidate.full_name || '')
    setEmail(candidate.email || '')
    setPhoneNumber(candidate.phone_number || '')
    setGender(
      candidate.gender ? (candidate.gender.toLowerCase() as Gender) : '',
    )
    setDob(candidate.date_of_birth ? candidate.date_of_birth.slice(0, 10) : '')
    setAddress(candidate.address || '')
    setLinkedInUrl(candidate.linked_in_url || '')
    setGithubUrl(candidate.github_url || '')
    setPortfolioUrl(candidate.portfolio_url || '')
  }, [candidate, isOpen])

  if (!isOpen || !candidate) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!fullName.trim()) {
      toast.error('Họ và tên ứng viên không được để trống.')
      return
    }

    const payload: PartialUpdateCandidatePayload = {
      full_name: fullName.trim(),
      email: email.trim() || null,
      phone_number: phoneNumber.trim() || null,
      gender: gender ? (gender.toLowerCase() as Gender) : null,
      date_of_birth: dob ? `${dob}T00:00:00Z` : null,
      address: address.trim() || null,
      linked_in_url: linkedInUrl.trim() || null,
      github_url: githubUrl.trim() || null,
      portfolio_url: portfolioUrl.trim() || null,
    }

    setIsSubmitting(true)
    try {
      const updated = await cvRepository.updateCandidate(candidate.id, payload)
      toast.success('Đã cập nhật thông tin ứng viên thành công!')
      onSuccess(updated)
      onClose()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể cập nhật thông tin ứng viên.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-[#1E2638]">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">👤</span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Chỉnh sửa thông tin ứng viên
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cập nhật thông tin hồ sơ cá nhân và kênh liên hệ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-3.5 pr-1">
          <div>
            <label htmlFor="edit-cand-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Họ và tên <span className="text-rose-500">*</span>
            </label>
            <input
              id="edit-cand-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn A"
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-cand-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Email
              </label>
              <input
                id="edit-cand-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="candidate@example.com"
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
              />
            </div>

            <div>
              <label htmlFor="edit-cand-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số điện thoại
              </label>
              <input
                id="edit-cand-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0912 345 678"
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-cand-gender" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Giới tính
              </label>
              <select
                id="edit-cand-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender | '')}
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
              >
                <option value="">Chưa chọn</option>
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
                <option value="other">Khác</option>
              </select>
            </div>

            <div>
              <label htmlFor="edit-cand-dob" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ngày sinh
              </label>
              <input
                id="edit-cand-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-cand-address" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Địa chỉ
            </label>
            <input
              id="edit-cand-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Hà Nội, Việt Nam"
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
            />
          </div>

          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-[#1E2638]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Liên kết mạng xã hội & Portfolio
            </span>
            <div className="space-y-2">
              <input
                id="edit-cand-linkedin"
                type="url"
                aria-label="LinkedIn URL"
                value={linkedInUrl}
                onChange={(e) => setLinkedInUrl(e.target.value)}
                placeholder="https://linkedin.com/in/username"
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-1.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
              />
              <input
                id="edit-cand-github"
                type="url"
                aria-label="GitHub URL"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/username"
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-1.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
              />
              <input
                id="edit-cand-portfolio"
                type="url"
                aria-label="Portfolio URL"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://portfolio.me"
                className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-1.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-[#1E2638]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2638] transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 shadow-xs transition cursor-pointer"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

