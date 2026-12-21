// Bảng hiển thị danh sách mẫu email và các thao tác quản lý.
import { type FC } from 'react'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import { DataTablePagination } from '@/presentation/components/table'
import { renderTemplateBadges } from '../utils/renderTemplateBadges'

export interface EmailTemplateTableProps {
  templates: EmailTemplate[]
  loading: boolean
  totalItems: number
  page: number
  pageSize: number
  isSettingDefault: string | null
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  onSetDefault: (template: EmailTemplate) => void
  onEdit: (template: EmailTemplate) => void
  onToggleActive: (template: EmailTemplate) => void
  onCreateFirst: () => void
}

export const EmailTemplateTable: FC<EmailTemplateTableProps> = ({
  templates,
  loading,
  totalItems,
  page,
  pageSize,
  isSettingDefault,
  onPageChange,
  onPageSizeChange,
  onSetDefault,
  onEdit,
  onToggleActive,
  onCreateFirst,
}) => {
  if (loading && templates.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-stone-400">
        <svg
          className="h-8 w-8 animate-spin text-emerald-500 mb-2"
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
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
        <span className="text-xs">Đang tải danh sách mẫu email...</span>
      </div>
    )
  }

  if (templates.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 dark:border-slate-800 py-16 text-center bg-white/50 dark:bg-[#111827]/40">
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 flex items-center justify-center mb-3">
          <svg
            className="w-6 h-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
        </div>
        <h3 className="text-sm font-bold text-stone-800 dark:text-slate-200 mb-1">
          Chưa có mẫu email nào
        </h3>
        <p className="text-xs text-stone-500 dark:text-slate-400 max-w-sm mb-4">
          Tạo mẫu thư mời để gửi ứng viên.
        </p>
        <button
          type="button"
          onClick={onCreateFirst}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 active:scale-95 transition cursor-pointer"
        >
          <svg
            className="w-4 h-4 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 4v16m8-8H4"
            />
          </svg>
          <span>Tạo mẫu email</span>
        </button>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 dark:border-[#222E42] bg-white dark:bg-[#131926] shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 dark:border-slate-800/80 bg-stone-50/75 dark:bg-[#0E1522] text-[11px] font-bold tracking-wider text-stone-900 dark:text-white uppercase">
            <tr>
              <th className="py-3.5 px-4 w-64">Tên mẫu</th>
              <th className="py-3.5 px-4">Xem trước nội dung</th>
              <th className="py-3.5 px-4 text-center w-32">Trạng thái</th>
              <th className="py-3.5 px-4 text-right w-48">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-slate-800/60">
            {templates.map((tpl) => (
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
                  <div className="text-[11px] text-stone-600 dark:text-slate-300 line-clamp-4 leading-relaxed whitespace-pre-line">
                    {renderTemplateBadges(tpl.body)}
                  </div>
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
                        onClick={() => onSetDefault(tpl)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-xl text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 transition cursor-pointer disabled:opacity-50 shadow-xs"
                        title="Đặt làm mẫu gửi mặc định"
                      >
                        {isSettingDefault === tpl.id ? (
                          <span className="w-3.5 h-3.5 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                            />
                          </svg>
                        )}
                      </button>
                    )}

                    {/* Sửa */}
                    <button
                      type="button"
                      onClick={() => onEdit(tpl)}
                      className="w-8 h-8 inline-flex items-center justify-center rounded-xl text-xs font-semibold text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 border border-stone-200 dark:border-slate-700 transition cursor-pointer shadow-xs"
                      title="Chỉnh sửa nội dung mẫu"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                        />
                      </svg>
                    </button>

                    {/* Bật / Tắt */}
                    {!tpl.is_default && (
                      <button
                        type="button"
                        onClick={() => onToggleActive(tpl)}
                        className={`w-8 h-8 inline-flex items-center justify-center rounded-xl text-xs font-medium border transition cursor-pointer shadow-xs ${
                          tpl.is_active
                            ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 border-rose-200 dark:border-rose-900/40'
                            : 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/40'
                        }`}
                        title={
                          tpl.is_active
                            ? 'Ngừng sử dụng mẫu này'
                            : 'Kích hoạt lại mẫu này'
                        }
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728m-9.9-2.829a5 5 0 010-7.07m7.072 0a5 5 0 010 7.07M13 12a1 1 0 11-2 0 1 1 0 012 0z"
                          />
                        </svg>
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
        total={totalItems}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        label="mẫu email"
      />
    </div>
  )
}
