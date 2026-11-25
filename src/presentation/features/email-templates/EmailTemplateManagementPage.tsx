import { useState, useEffect, useCallback, type FC } from 'react'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import { emailTemplateApi } from '@/infrastructure/services/emailTemplateApi'
import { EmailTemplateModal } from './components/EmailTemplateModal'
import { DataTablePagination } from '@/presentation/components/table'
import { toast } from 'sonner'
import '@/presentation/features/recruitment-sessions/sessions.css'

export const EmailTemplateManagementPage: FC = () => {
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Pagination
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null)
  const [isSettingDefault, setIsSettingDefault] = useState<string | null>(null)

  const fetchTemplates = useCallback(async () => {
    setLoading(true)
    try {
      const res = await emailTemplateApi.list({
        page: 1,
        page_size: 100,
        include_inactive: true,
      })
      setTemplates(res.items || [])
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Không thể tải danh sách mẫu email.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTemplates()
  }, [fetchTemplates])

  const handleSetDefault = async (template: EmailTemplate) => {
    if (template.is_default) return
    setIsSettingDefault(template.id)
    try {
      await emailTemplateApi.setDefault(template.id)
      toast.success(`Đã đặt "${template.name}" làm mẫu email mặc định.`)
      fetchTemplates()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Không thể đặt làm mẫu mặc định.',
      )
    } finally {
      setIsSettingDefault(null)
    }
  }

  const handleToggleActive = async (template: EmailTemplate) => {
    try {
      await emailTemplateApi.update(template.id, {
        name: template.name,
        kind: template.kind,
        subject: template.subject,
        body: template.body,
        is_active: !template.is_active,
      })
      toast.success(
        template.is_active
          ? `Đã tạm dừng sử dụng mẫu "${template.name}".`
          : `Đã kích hoạt lại mẫu "${template.name}".`,
      )
      fetchTemplates()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Không thể cập nhật trạng thái mẫu email.',
      )
    }
  }

  // Filtered by search query
  const filteredTemplates = templates.filter((tpl) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    return (
      tpl.name.toLowerCase().includes(q) ||
      tpl.subject.toLowerCase().includes(q) ||
      tpl.body.toLowerCase().includes(q)
    )
  })

  // Paginated slice
  const paginatedTemplates = filteredTemplates.slice(
    (page - 1) * pageSize,
    page * pageSize,
  )

  return (
    <div className="rs-page">
      {/* ── Filter Controls Bar ── */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs mb-6 dark:border-[#222E42] dark:bg-[#131926]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-[280px] max-w-md">
            <div className="relative w-full">
              <svg
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 dark:text-slate-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setPage(1)
                }}
                placeholder="Tìm theo tên mẫu, tiêu đề..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 dark:border-[#222E42] dark:bg-[#0E1522] py-2 pl-10 pr-8 text-xs font-medium text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-500 shadow-xs focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/15 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-slate-300 p-0.5 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchTemplates}
              title="Làm mới danh sách"
              aria-label="Làm mới"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 dark:border-[#222E42] bg-white dark:bg-[#0E1522] text-stone-600 hover:text-stone-900 dark:text-slate-300 dark:hover:text-white shadow-xs transition hover:bg-stone-50 dark:hover:bg-slate-800/60 cursor-pointer"
            >
              <svg
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTemplate(null)
                setIsModalOpen(true)
              }}
              title="Thêm mẫu email"
              aria-label="Thêm mẫu email"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs hover:bg-emerald-700 active:scale-95 transition cursor-pointer"
            >
              <svg
                className="w-4.5 h-4.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.4}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* ── Table Content ── */}
      {loading && templates.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-stone-400">
          <svg className="h-8 w-8 animate-spin text-emerald-500 mb-2" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xs">Đang tải danh sách mẫu email...</span>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 dark:border-slate-800 py-16 text-center bg-white/50 dark:bg-[#111827]/40">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 flex items-center justify-center mb-3">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="text-sm font-bold text-stone-800 dark:text-slate-200 mb-1">
            Chưa có mẫu email nào
          </h3>
          <p className="text-xs text-stone-500 dark:text-slate-400 max-w-sm mb-4">
            Tạo mẫu thư mời phỏng vấn chuẩn để HR sử dụng khi liên hệ với ứng viên.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingTemplate(null)
              setIsModalOpen(true)
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 active:scale-95 transition cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            <span>Tạo mẫu email đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-100 dark:border-slate-800/80 bg-stone-50/75 dark:bg-[#0E1522] text-[11px] font-bold tracking-wider text-stone-500 dark:text-slate-400 uppercase">
                <tr>
                  <th className="py-3.5 px-4 w-64">Tên mẫu</th>
                  <th className="py-3.5 px-4">Xem trước nội dung</th>
                  <th className="py-3.5 px-4 text-center w-32">Trạng thái</th>
                  <th className="py-3.5 px-4 text-right w-48">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-slate-800/60">
                {paginatedTemplates.map((tpl) => (
                  <tr
                    key={tpl.id}
                    className="hover:bg-emerald-50/30 dark:hover:bg-[#161F30]/60 transition-colors"
                  >
                    {/* Tên mẫu */}
                    <td className="py-3.5 px-4 align-top">
                      <div className="flex items-center gap-2">
                        <span
                          className="font-bold text-stone-900 dark:text-white text-xs"
                          title={`Tiêu đề: ${tpl.subject}`}
                        >
                          {tpl.name}
                        </span>
                        {tpl.is_default && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-700 shrink-0">
                            ★ Mặc định
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Preview nội dung */}
                    <td className="py-3.5 px-4 align-top">
                      <p className="text-[11px] text-stone-600 dark:text-slate-300 line-clamp-4 leading-relaxed whitespace-pre-line">
                        {tpl.body}
                      </p>
                    </td>

                    {/* Trạng thái */}
                    <td className="py-3.5 px-4 text-center align-top">
                      {tpl.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          ● Đang dùng
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-stone-100 text-stone-500 dark:bg-slate-800 dark:text-slate-400 border border-stone-200 dark:border-slate-700">
                          ○ Tạm dừng
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right align-top">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {/* Đặt mặc định */}
                        {!tpl.is_default && tpl.is_active && (
                          <button
                            type="button"
                            disabled={isSettingDefault === tpl.id}
                            onClick={() => handleSetDefault(tpl)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 transition cursor-pointer disabled:opacity-50"
                            title="Đặt làm mẫu gửi mặc định"
                          >
                            {isSettingDefault === tpl.id ? '...' : 'Đặt mặc định'}
                          </button>
                        )}

                        {/* Sửa */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTemplate(tpl)
                            setIsModalOpen(true)
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 border border-stone-200 dark:border-slate-700 transition cursor-pointer"
                          title="Chỉnh sửa nội dung mẫu"
                        >
                          Sửa
                        </button>

                        {/* Bật / Tắt */}
                        {!tpl.is_default && (
                          <button
                            type="button"
                            onClick={() => handleToggleActive(tpl)}
                            className={`inline-flex items-center px-2 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                              tpl.is_active
                                ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 border-rose-200 dark:border-rose-900/40'
                                : 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/40'
                            }`}
                            title={tpl.is_active ? 'Ngừng sử dụng mẫu này' : 'Kích hoạt lại mẫu này'}
                          >
                            {tpl.is_active ? 'Tắt' : 'Bật'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phân trang */}
          <DataTablePagination
            page={page}
            pageSize={pageSize}
            total={filteredTemplates.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            label="mẫu email"
          />
        </div>
      )}

      {/* ── Modal Create / Edit ── */}
      <EmailTemplateModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingTemplate(null)
        }}
        template={editingTemplate}
        onSuccess={() => {
          fetchTemplates()
        }}
      />
    </div>
  )
}
export default EmailTemplateManagementPage
