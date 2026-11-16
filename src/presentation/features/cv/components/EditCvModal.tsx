import { useEffect, useState, type FC, type FormEvent } from 'react'
import {
  type CVDetail,
  type LanguagePatchItem,
  type PartialUpdateCvPayload,
  type SkillPatchItem,
} from '@/domain/models/CV'
import { useRepository } from '@/di/RepositoriesProvider'
import { toast } from 'sonner'

interface EditCvModalProps {
  isOpen: boolean
  cv: CVDetail | null
  onClose: () => void
  onSuccess: (updated: CVDetail) => void
  defaultTab?: 'general' | 'skills' | 'languages'
}

type ModalTab = 'general' | 'skills' | 'languages'

export const EditCvModal: FC<EditCvModalProps> = ({
  isOpen,
  cv,
  onClose,
  onSuccess,
  defaultTab = 'general',
}) => {
  const { cvRepository } = useRepository()

  const [activeTab, setActiveTab] = useState<ModalTab>(defaultTab)

  // General fields
  const [title, setTitle] = useState(cv?.title || '')
  const [summary, setSummary] = useState(cv?.summary || '')
  const [monthsExp, setMonthsExp] = useState<string>(
    cv?.total_months_of_experience != null
      ? String(cv.total_months_of_experience)
      : '',
  )
  const [expectedSalary, setExpectedSalary] = useState<string>(
    cv?.expected_salary != null ? String(cv.expected_salary) : '',
  )
  const [currency, setCurrency] = useState(cv?.currency || 'VND')
  const [availableFrom, setAvailableFrom] = useState(
    cv?.available_from ? cv.available_from.slice(0, 10) : '',
  )

  // Skills
  const [skills, setSkills] = useState<SkillPatchItem[]>([])
  const [newSkillName, setNewSkillName] = useState('')
  const [newSkillType, setNewSkillType] = useState<'TECHNICAL' | 'SOFT'>('TECHNICAL')
  const [newSkillExpYears, setNewSkillExpYears] = useState('')

  // Languages
  const [languages, setLanguages] = useState<LanguagePatchItem[]>([])
  const [newLangName, setNewLangName] = useState('')
  const [newLangCode, setNewLangCode] = useState('')
  const [newLangProficiency, setNewLangProficiency] = useState<string>('intermediate')
  const [newLangCert, setNewLangCert] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sync state whenever cv changes
  useEffect(() => {
    if (!cv) return
    setActiveTab(defaultTab)
    setTitle(cv.title || '')
    setSummary(cv.summary || '')
    setMonthsExp(
      cv.total_months_of_experience != null
        ? String(cv.total_months_of_experience)
        : '',
    )
    setExpectedSalary(
      cv.expected_salary != null ? String(cv.expected_salary) : '',
    )
    setCurrency(cv.currency || 'VND')
    setAvailableFrom(cv.available_from ? cv.available_from.slice(0, 10) : '')

    // Populate skills
    const mappedSkills: SkillPatchItem[] = (cv.skills || []).map((s) => ({
      cv_skill_id: s.cv_skill_id || null,
      skill_id: s.skill_id || null,
      skill_type: (s.skill_type === 'SOFT' ? 'SOFT' : 'TECHNICAL') as 'TECHNICAL' | 'SOFT',
      name: s.name,
      months_of_experience:
        s.months_of_experience != null
          ? s.months_of_experience
          : s.years_of_experience != null
            ? Math.round(Number(s.years_of_experience) * 12)
            : null,
      description: s.description || null,
    }))
    setSkills(mappedSkills)
    setNewSkillName('')
    setNewSkillExpYears('')

    // Populate languages
    const mappedLangs: LanguagePatchItem[] = (cv.languages || []).map((l) => ({
      cv_language_id: l.cv_language_id || null,
      language_id: l.language_id || null,
      name: l.name,
      code: l.code || null,
      proficiency: l.proficiency || null,
      certificate: l.certificate || null,
    }))
    setLanguages(mappedLangs)
    setNewLangName('')
    setNewLangCode('')
    setNewLangCert('')
  }, [cv, isOpen, defaultTab])

  if (!isOpen || !cv) return null

  const handleAddSkill = (e?: React.MouseEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault()
    const name = newSkillName.trim()
    if (!name) return

    if (skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      toast.error(`Kỹ năng "${name}" đã có trong danh sách.`)
      return
    }

    const months = newSkillExpYears
      ? Math.max(0, Math.round(parseFloat(newSkillExpYears) * 12))
      : null

    setSkills((prev) => [
      ...prev,
      {
        skill_type: newSkillType,
        name,
        months_of_experience: months,
      },
    ])
    setNewSkillName('')
    setNewSkillExpYears('')
  }

  const handleRemoveSkill = (skillName: string) => {
    setSkills((prev) => prev.filter((s) => s.name !== skillName))
  }

  const handleAddLanguage = (e?: React.MouseEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault()
    const name = newLangName.trim()
    if (!name) return

    if (languages.some((l) => l.name.toLowerCase() === name.toLowerCase())) {
      toast.error(`Ngoại ngữ "${name}" đã có trong danh sách.`)
      return
    }

    setLanguages((prev) => [
      ...prev,
      {
        name,
        code: newLangCode.trim().toUpperCase() || null,
        proficiency: newLangProficiency || null,
        certificate: newLangCert.trim() || null,
      },
    ])
    setNewLangName('')
    setNewLangCode('')
    setNewLangCert('')
  }

  const handleRemoveLanguage = (langName: string) => {
    setLanguages((prev) => prev.filter((l) => l.name !== langName))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.error('Vị trí ứng tuyển không được để trống.')
      setActiveTab('general')
      return
    }

    const payload: PartialUpdateCvPayload = {
      title: title.trim(),
      summary: summary.trim() || null,
      total_months_of_experience:
        monthsExp !== '' ? Math.max(0, parseInt(monthsExp, 10)) : null,
      expected_salary:
        expectedSalary !== '' ? Math.max(0, parseFloat(expectedSalary)) : null,
      currency: currency.trim() || null,
      available_from: availableFrom ? `${availableFrom}T00:00:00Z` : null,
      skills: skills.map((s) => ({
        cv_skill_id: s.cv_skill_id || null,
        skill_id: s.skill_id || null,
        skill_type: s.skill_type,
        name: s.name,
        months_of_experience: s.months_of_experience ?? null,
      })),
      languages: languages.map((l) => ({
        cv_language_id: l.cv_language_id || null,
        language_id: l.language_id || null,
        name: l.name,
        code: l.code || null,
        proficiency: l.proficiency || null,
        certificate: l.certificate || null,
      })),
    }

    setIsSubmitting(true)
    try {
      const updated = await cvRepository.updateCv(cv.id, payload)
      toast.success('Đã cập nhật thông tin hồ sơ CV thành công!')
      onSuccess(updated)
      onClose()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.error?.message ||
          'Không thể cập nhật thông tin CV.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const technicalSkills = skills.filter((s) => s.skill_type === 'TECHNICAL')
  const softSkills = skills.filter((s) => s.skill_type === 'SOFT')

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-2xl p-6 text-slate-800 dark:text-slate-100 transition-all max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100 dark:border-[#1E2638]">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">📄</span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Chỉnh sửa hồ sơ CV ứng viên
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cập nhật thông tin chức danh, kinh nghiệm, mức lương và bộ kỹ năng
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

        {/* Tab switch */}
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-[#1E2638] pb-3 mb-4">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === 'general'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1C2638]'
            }`}
          >
            Thông tin chung
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('skills')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === 'skills'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1C2638]'
            }`}
          >
            <span>Kỹ năng</span>
            <span
              className={`rounded-full px-1.5 text-[10px] font-bold ${
                activeTab === 'skills'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {skills.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('languages')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === 'languages'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1C2638]'
            }`}
          >
            <span>Ngoại ngữ</span>
            <span
              className={`rounded-full px-1.5 text-[10px] font-bold ${
                activeTab === 'languages'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {languages.length}
            </span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-4 pr-1">
          {activeTab === 'general' && (
            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="edit-cv-title"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Vị trí ứng tuyển / Tiêu đề hồ sơ <span className="text-rose-500">*</span>
                </label>
                <input
                  id="edit-cv-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Senior Frontend Engineer"
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-cv-summary"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Tóm tắt hồ sơ (Professional Summary)
                </label>
                <textarea
                  id="edit-cv-summary"
                  rows={4}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Tóm tắt ngắn gọn kinh nghiệm, thế mạnh và định hướng nghề nghiệp..."
                  className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] p-3 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-cv-exp"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Tổng kinh nghiệm (tháng)
                  </label>
                  <input
                    id="edit-cv-exp"
                    type="number"
                    min={0}
                    value={monthsExp}
                    onChange={(e) => setMonthsExp(e.target.value)}
                    placeholder="VD: 36 (3 năm)"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                  />
                  {monthsExp && Number(monthsExp) > 0 && (
                    <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                      ≈ {(Number(monthsExp) / 12).toFixed(1)} năm kinh nghiệm
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="edit-cv-available"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Có thể bắt đầu làm việc từ
                  </label>
                  <input
                    id="edit-cv-available"
                    type="date"
                    value={availableFrom}
                    onChange={(e) => setAvailableFrom(e.target.value)}
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="edit-cv-salary"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Mức lương mong muốn
                  </label>
                  <input
                    id="edit-cv-salary"
                    type="number"
                    min={0}
                    value={expectedSalary}
                    onChange={(e) => setExpectedSalary(e.target.value)}
                    placeholder="VD: 25000000"
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-cv-currency"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Đơn vị tiền tệ
                  </label>
                  <select
                    id="edit-cv-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
                  >
                    <option value="VND">VND</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'skills' && (
            <div className="space-y-4">
              {/* Add new skill inline form */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50/70 dark:bg-[#0E1522] space-y-2.5">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  ＋ Thêm kỹ năng mới
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-6">
                    <input
                      type="text"
                      value={newSkillName}
                      onChange={(e) => setNewSkillName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddSkill(e)
                      }}
                      placeholder="Tên kỹ năng (VD: React, Docker, Teamwork...)"
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={newSkillType}
                      onChange={(e) =>
                        setNewSkillType(e.target.value as 'TECHNICAL' | 'SOFT')
                      }
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-2.5 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
                    >
                      <option value="TECHNICAL">Kỹ thuật</option>
                      <option value="SOFT">Kỹ năng mềm</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={newSkillExpYears}
                      onChange={(e) => setNewSkillExpYears(e.target.value)}
                      placeholder="Số năm KN"
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-2.5 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                    />
                    <button
                      type="button"
                      onClick={handleAddSkill}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 transition cursor-pointer shrink-0"
                    >
                      Thêm
                    </button>
                  </div>
                </div>
              </div>

              {/* Technical skills section */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Kỹ năng chuyên môn / Kỹ thuật ({technicalSkills.length})
                </p>
                {technicalSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {technicalSkills.map((s) => (
                      <span
                        key={s.name}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#101725] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <span>{s.name}</span>
                        {s.months_of_experience != null && s.months_of_experience > 0 && (
                          <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/60 px-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            {(s.months_of_experience / 12).toFixed(1)}y
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(s.name)}
                          className="text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 text-xs ml-0.5 transition cursor-pointer"
                          title="Xóa kỹ năng này"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs italic text-slate-400">
                    Chưa có kỹ năng kỹ thuật nào. Hãy thêm ở ô phía trên.
                  </p>
                )}
              </div>

              {/* Soft skills section */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  Kỹ năng mềm ({softSkills.length})
                </p>
                {softSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {softSkills.map((s) => (
                      <span
                        key={s.name}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300"
                      >
                        <span>{s.name}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(s.name)}
                          className="text-amber-600 hover:text-rose-500 dark:hover:text-rose-400 text-xs ml-0.5 transition cursor-pointer"
                          title="Xóa kỹ năng này"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs italic text-slate-400">
                    Chưa có kỹ năng mềm nào.
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'languages' && (
            <div className="space-y-4">
              {/* Add new language inline form */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50/70 dark:bg-[#0E1522] space-y-2.5">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  ＋ Thêm ngoại ngữ mới
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      value={newLangName}
                      onChange={(e) => setNewLangName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddLanguage(e)
                      }}
                      placeholder="Tên ngoại ngữ (VD: Tiếng Anh, Tiếng Nhật...)"
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={newLangCode}
                      onChange={(e) => setNewLangCode(e.target.value)}
                      placeholder="Mã (EN, JA...)"
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-2.5 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition uppercase"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={newLangProficiency}
                      onChange={(e) => setNewLangProficiency(e.target.value)}
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-2.5 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
                    >
                      <option value="beginner">Mới bắt đầu</option>
                      <option value="elementary">Sơ cấp</option>
                      <option value="intermediate">Trung cấp</option>
                      <option value="advanced">Nâng cao</option>
                      <option value="fluent">Thành thạo</option>
                      <option value="native">Bản ngữ</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newLangCert}
                      onChange={(e) => setNewLangCert(e.target.value)}
                      placeholder="Chứng chỉ (IELTS, TOEIC...)"
                      className="w-full text-xs rounded-xl border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#131926] px-2.5 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                    />
                    <button
                      type="button"
                      onClick={handleAddLanguage}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 transition cursor-pointer shrink-0"
                    >
                      Thêm
                    </button>
                  </div>
                </div>
              </div>

              {/* Language list */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-500" />
                  Danh sách ngoại ngữ ({languages.length})
                </p>
                {languages.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {languages.map((l) => (
                      <div
                        key={l.name}
                        className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#101725] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <span className="font-bold text-slate-800 dark:text-slate-100">
                            {l.name}
                          </span>
                          {l.code && (
                            <span className="ml-1 text-[10px] font-mono text-slate-400 uppercase">
                              ({l.code})
                            </span>
                          )}
                          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {l.proficiency && (
                              <span className="rounded bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.2 text-[10px]">
                                {l.proficiency}
                              </span>
                            )}
                            {l.certificate && (
                              <span className="truncate">{l.certificate}</span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveLanguage(l.name)}
                          className="text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 text-xs p-1 transition cursor-pointer shrink-0"
                          title="Xóa ngoại ngữ này"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs italic text-slate-400">
                    Chưa có ngoại ngữ nào được thêm.
                  </p>
                )}
              </div>
            </div>
          )}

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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 shadow-xs transition cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Đang lưu...' : 'Lưu tất cả thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
