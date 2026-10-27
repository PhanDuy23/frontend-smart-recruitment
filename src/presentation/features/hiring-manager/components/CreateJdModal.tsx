import { useState } from 'react'
import type { CreateJdInput } from '@/domain/models/JobDescription'
import { useJdManagement } from '@/presentation/hooks/jd/useJdManagement'
import { toast } from 'sonner'

export interface CreateJdModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit?: (input: CreateJdInput) => void
  onSuccess?: (newJd?: any) => void
}

export default function CreateJdModal({
  isOpen,
  onClose,
  onSubmit,
  onSuccess,
}: CreateJdModalProps) {
  const { createJd } = useJdManagement()
  // Tiêu đề vị trí
  const [title, setTitle] = useState('')
  const [department, setDepartment] = useState('')
  const [location, setLocation] = useState('')
  const [headcount, setHeadcount] = useState('1')
  const [deadline, setDeadline] = useState('')

  // 1. Mô tả công việc (Điền thủ công)
  const [description, setDescription] = useState('')

  // 2. Yêu cầu: +Kĩ năng (Điền thủ công)
  const [skills, setSkills] = useState('')

  // 2. Yêu cầu: +Kinh nghiệm (Điền thủ công)
  const [experience, setExperience] = useState('')

  // 2. Yêu cầu: +Ngoại ngữ (Điền thủ công)
  const [languages, setLanguages] = useState('')

  // 3. Ghi chú (Điền thủ công)
  const [notes, setNotes] = useState('')

  if (!isOpen) return null

  const resetForm = () => {
    setTitle('')
    setDepartment('')
    setLocation('')
    setHeadcount('1')
    setDeadline('')
    setDescription('')
    setSkills('')
    setExperience('')
    setLanguages('')
    setNotes('')
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleFormSubmit = (status: 'active' | 'draft' = 'active') => {
    if (!title.trim()) {
      toast.error('Vui lòng nhập tiêu đề vị trí tuyển dụng!')
      return
    }

    if (!description.trim()) {
      toast.error('Vui lòng nhập mô tả công việc!')
      return
    }

    if (!skills.trim()) {
      toast.error('Vui lòng nhập yêu cầu kĩ năng!')
      return
    }

    if (!experience.trim()) {
      toast.error('Vui lòng nhập yêu cầu kinh nghiệm!')
      return
    }

    const jdData: CreateJdInput = {
      title,
      department: department.trim() || 'Kỹ thuật phần mềm',
      location: location.trim() || 'Hà Nội',
      headcount: parseInt(headcount) || 1,
      status,
      deadline: deadline.trim() || 'Không giới hạn',
      description,
      skills,
      experience,
      languages,
      notes,
    }

    if (onSubmit) {
      onSubmit(jdData)
    } else {
      const created = createJd(jdData)
      toast.success('Đã tạo thành công mô tả công việc (JD)')
      onSuccess?.(created)
    }

    handleClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-900/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="flex flex-col w-full max-w-2xl max-h-[92vh] rounded-2xl border border-stone-200/90 bg-white shadow-2xl font-sans overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200/80 bg-stone-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-900 text-white shadow-sm">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-stone-900">
                Tạo JD phiên tuyển dụng
              </h2>
              <p className="text-xs text-stone-500">
                Nhập thủ công thông tin và tiêu chí JD cho phiên tuyển dụng
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-stone-400 hover:text-stone-700 p-1.5 rounded-lg hover:bg-stone-200/60 transition"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form Body - Toàn bộ điền thủ công */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Tiêu đề vị trí */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-stone-700">
              Tiêu đề vị trí <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Senior Frontend Engineer, AI Engineer, Backend Go..."
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
            />
          </div>

          {/* Phòng ban, Địa điểm, Số lượng, Hạn nộp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">
                Phòng ban
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="VD: Kỹ thuật phần mềm, Product, AI..."
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">
                Địa điểm làm việc
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="VD: Hà Nội (Hybrid), TP. Hồ Chí Minh..."
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">
                Số lượng tuyển
              </label>
              <input
                type="number"
                min={1}
                value={headcount}
                onChange={(e) => setHeadcount(e.target.value)}
                placeholder="1"
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700">
                Hạn nộp hồ sơ
              </label>
              <input
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="VD: 30/11/2026 hoặc Cuối tháng này"
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs"
              />
            </div>
          </div>

          {/* 1. Mô tả công việc */}
          <div className="space-y-1 pt-2 border-t border-stone-200/70">
            <label className="text-xs font-semibold text-stone-700">
              Mô tả công việc <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Nhập nội dung mô tả công việc (trách nhiệm, nhiệm vụ hàng ngày, công việc cụ thể...)"
              className="w-full rounded-xl border border-stone-200 bg-white p-3 text-xs sm:text-sm text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs leading-relaxed"
            />
          </div>

          {/* 2. Yêu cầu: +Kĩ năng */}
          <div className="space-y-1 pt-2 border-t border-stone-200/70">
            <label className="text-xs font-semibold text-stone-700 flex items-center gap-1">
              <span className="text-amber-600 font-bold">+</span> Kĩ năng <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="Nhập thủ công các kĩ năng yêu cầu (VD: React, TypeScript, Tailwind, REST API, Docker, Quản lý state...)"
              className="w-full rounded-xl border border-stone-200 bg-white p-3 text-xs sm:text-sm text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs leading-relaxed"
            />
          </div>

          {/* 2. Yêu cầu: +Kinh nghiệm */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-stone-700 flex items-center gap-1">
              <span className="text-amber-600 font-bold">+</span> Kinh nghiệm <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="Nhập thủ công yêu cầu kinh nghiệm (VD: Tối thiểu 2-3 năm kinh nghiệm, từng phát triển dự án quy mô lớn...)"
              className="w-full rounded-xl border border-stone-200 bg-white p-3 text-xs sm:text-sm text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs leading-relaxed"
            />
          </div>

          {/* 2. Yêu cầu: +Ngoại ngữ */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-stone-700 flex items-center gap-1">
              <span className="text-amber-600 font-bold">+</span> Ngoại ngữ
            </label>
            <textarea
              rows={2}
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              placeholder="Nhập thủ công yêu cầu ngoại ngữ (VD: Tiếng Anh đọc hiểu tài liệu chuyên ngành và giao tiếp cơ bản, hoặc IELTS 6.0...)"
              className="w-full rounded-xl border border-stone-200 bg-white p-3 text-xs sm:text-sm text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs leading-relaxed"
            />
          </div>

          {/* 3. Ghi chú */}
          <div className="space-y-1 pt-2 border-t border-stone-200/70">
            <label className="text-xs font-semibold text-stone-700">
              Ghi chú
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nhập thủ công ghi chú thêm (VD: Ưu tiên ứng viên có thể onboard ngay, chế độ làm việc hybrid, dải lương dự kiến...)"
              className="w-full rounded-xl border border-stone-200 bg-white p-3 text-xs sm:text-sm text-stone-900 placeholder-stone-400 outline-none transition focus:border-stone-400 focus:ring-2 focus:ring-stone-900/10 shadow-xs leading-relaxed"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-stone-200/80 bg-stone-50/70 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 transition shadow-xs"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={() => handleFormSubmit('draft')}
            className="rounded-xl border border-stone-300 bg-stone-100 px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-200 transition shadow-xs"
          >
            Lưu bản nháp
          </button>
          <button
            type="button"
            onClick={() => handleFormSubmit('active')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-stone-800 active:scale-[0.98] transition"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
            <span>Tạo JD</span>
          </button>
        </div>
      </div>
    </div>
  )
}
