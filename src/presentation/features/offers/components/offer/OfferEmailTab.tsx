// Tab soạn và gửi thư mời nhận việc (Offer) trong SetOfferModal.
import type { FC, RefObject } from 'react'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import {
  domToText,
  interpolateVariables,
} from '@/presentation/features/email-templates/utils/renderTemplateBadges'
import { EmailPreviewPanel } from '@/presentation/components/editor/EmailPreviewPanel'

export interface OfferEmailTabProps {
  templates: EmailTemplate[]
  selectedTemplateId: string
  loadingTemplates: boolean
  recipient: string
  subject: string
  body: string
  emailViewMode: 'edit' | 'preview'
  resolvedVariables: Record<string, string>
  isSendingEmail: boolean
  editorRef: RefObject<HTMLDivElement | null>
  onChangeTemplateId: (id: string) => void
  onChangeRecipient: (email: string) => void
  onChangeSubject: (subject: string) => void
  onChangeBody: (body: string) => void
  onChangeEmailViewMode: (mode: 'edit' | 'preview') => void
  onFillAllData: () => void
  onClose: () => void
  onSendEmail: () => void
}

export const OfferEmailTab: FC<OfferEmailTabProps> = ({
  templates,
  selectedTemplateId,
  loadingTemplates,
  recipient,
  subject,
  body,
  emailViewMode,
  resolvedVariables,
  isSendingEmail,
  editorRef,
  onChangeTemplateId,
  onChangeRecipient,
  onChangeSubject,
  onChangeBody,
  onChangeEmailViewMode,
  onFillAllData,
  onClose,
  onSendEmail,
}) => {
  return (
    <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
      {/* Template Selector */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs font-semibold text-stone-700 dark:text-slate-300">
            Mẫu email
          </label>
          {loadingTemplates && (
            <span className="text-[11px] text-emerald-600 animate-pulse">
              Đang tải mẫu...
            </span>
          )}
        </div>
        <select
          value={selectedTemplateId}
          onChange={(e) => onChangeTemplateId(e.target.value)}
          className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 cursor-pointer"
        >
          <option value="DEFAULT_OFFER">
            ★ Mẫu thư Offer chuẩn (Hệ thống đề xuất)
          </option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} {t.is_default ? '(Mặc định)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Email Recipient */}
      <div>
        <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
          Email người nhận <span className="text-rose-500">*</span>
        </label>
        <input
          type="email"
          required
          value={recipient}
          onChange={(e) => onChangeRecipient(e.target.value)}
          placeholder="candidate@example.com"
          className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500"
        />
      </div>

      {/* Email Subject */}
      <div>
        <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
          Tiêu đề email <span className="text-rose-500">*</span>
        </label>
        {emailViewMode === 'edit' ? (
          <div key="subject-edit">
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => onChangeSubject(e.target.value)}
              placeholder="Tiêu đề thư mời nhận việc..."
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 placeholder-stone-400 transition focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 dark:placeholder-slate-500 font-mono"
            />
          </div>
        ) : (
          <div
            key="subject-preview"
            className="w-full rounded-xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/30 px-3.5 py-2 text-xs font-bold text-emerald-950 dark:text-emerald-100"
          >
            {interpolateVariables(subject, resolvedVariables)}
          </div>
        )}
      </div>

      {/* Email Body & Preview Toggle */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <label className="text-xs font-semibold text-stone-700 dark:text-slate-300">
              Nội dung email:
            </label>
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onChangeEmailViewMode('edit')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                  emailViewMode === 'edit'
                    ? 'bg-white text-emerald-800 shadow-2xs dark:bg-slate-900 dark:text-emerald-300'
                    : 'text-stone-500 hover:text-stone-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Soạn thảo
              </button>
              <button
                type="button"
                onClick={() => onChangeEmailViewMode('preview')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  emailViewMode === 'preview'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-stone-500 hover:text-stone-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span>Xem trước</span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
              </button>
            </div>
          </div>

          {emailViewMode === 'edit' && (
            <button
              type="button"
              onClick={onFillAllData}
              className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
            >
              + Điền sẵn dữ liệu
            </button>
          )}
        </div>

        {/* Mode 1: Soạn thảo với Badge trực tiếp */}
        {emailViewMode === 'edit' ? (
          <div key="email-edit-mode" className="space-y-2">
            <div
              key="email-editor"
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={() => {
                if (editorRef.current) {
                  onChangeBody(domToText(editorRef.current))
                }
              }}
              className="w-full min-h-[190px] max-h-[320px] rounded-xl border border-stone-200 bg-white p-3.5 text-xs leading-relaxed text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-[#182234] dark:text-slate-100 overflow-y-auto whitespace-pre-wrap font-sans"
            />
          </div>
        ) : (
          <EmailPreviewPanel
            senderText={`${resolvedVariables.company_name} <${resolvedVariables.company_email || 'recruitment@smart-recruitment.vn'}>`}
            recipientText={`${resolvedVariables.candidate_name} <${recipient || 'Chưa có email'}>`}
            subject={subject}
            body={body}
            resolvedVariables={resolvedVariables}
          />
        )}
      </div>

      {/* Footer Actions for Tab 2 */}
      <div className="flex items-center justify-end border-t border-stone-100 px-0 pt-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSendingEmail}
            className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={onSendEmail}
            disabled={isSendingEmail}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
          >
            {isSendingEmail ? (
              <>
                <div className="h-3 w-3 animate-spin rounded-full border border-white border-t-transparent" />
                <span>Đang gửi thư...</span>
              </>
            ) : (
              <>
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                  />
                </svg>
                <span>Gửi thư Offer</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
