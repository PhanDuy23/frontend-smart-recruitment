// Tab soạn và gửi thư mời phỏng vấn bên trong modal đặt lịch.
import type { FC, RefObject } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import {
  domToText,
  interpolateVariables,
  renderTemplateBadges,
} from '@/presentation/features/email-templates/utils/renderTemplateBadges'
import { EmailPreviewPanel } from '@/presentation/components/editor/EmailPreviewPanel'

const QUICK_VARIABLES = [
  { key: 'candidate_name', label: 'Tên ứng viên' },
  { key: 'interview_schedule', label: 'Thời gian PV' },
  { key: 'company_name', label: 'Tên công ty' },
  { key: 'position', label: 'Vị trí' },
  { key: 'interview_mode', label: 'Hình thức PV' },
  { key: 'interview_location', label: 'Địa điểm / Link' },
  { key: 'company_signature', label: 'Chữ ký công ty' },
]

export interface InterviewInviteEmailTabProps {
  cv: CVDetail
  selectedDate: string
  selectedHour: string
  resolvedVariables: Record<string, string>
  templates: EmailTemplate[]
  selectedTemplateId: string
  loadingTemplates: boolean
  recipient: string
  subject: string
  body: string
  emailViewMode: 'edit' | 'preview'
  isSendingEmail: boolean
  editorRef: RefObject<HTMLDivElement | null>
  onBackToSchedule: () => void
  onChangeTemplateId: (id: string) => void
  onChangeRecipient: (email: string) => void
  onChangeSubject: (subject: string) => void
  onChangeBody: (body: string) => void
  onChangeEmailViewMode: (mode: 'edit' | 'preview') => void
  onQuickFillGoogleMeet: () => void
  onQuickFillOffice: () => void
  onFillAllData: () => void
  onInsertVariable: (key: string, label: string) => void
  onClose: () => void
  onSendEmail: () => void
}

export const InterviewInviteEmailTab: FC<InterviewInviteEmailTabProps> = ({
  cv,
  selectedDate,
  selectedHour,
  resolvedVariables,
  templates,
  selectedTemplateId,
  loadingTemplates,
  recipient,
  subject,
  body,
  emailViewMode,
  isSendingEmail,
  editorRef,
  onBackToSchedule,
  onChangeTemplateId,
  onChangeRecipient,
  onChangeSubject,
  onChangeBody,
  onChangeEmailViewMode,
  onQuickFillGoogleMeet,
  onQuickFillOffice,
  onFillAllData,
  onInsertVariable,
  onClose,
  onSendEmail,
}) => {
  return (
    <div className="flex flex-1 flex-col min-h-0 overflow-hidden bg-white dark:bg-[#0B0F17]">
      <div className="flex-1 overflow-y-auto p-6 space-y-5 min-h-0">
        {/* 1. Thông báo lịch hẹn đã chọn */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Lịch phỏng vấn đã chọn:
              </p>
              <h4 className="mt-0.5 text-base font-bold text-emerald-950 dark:text-emerald-100">
                {selectedDate && selectedHour
                  ? `${selectedHour} — ${new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                      'vi-VN',
                      {
                        weekday: 'long',
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      },
                    )}`
                  : cv?.interview_schedule
                    ? resolvedVariables.interview_schedule
                    : 'Chưa chọn'}
              </h4>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                Ứng viên:{' '}
                <strong>{cv.candidate?.full_name || 'Ứng viên'}</strong> (
                {recipient || 'Chưa có email'})
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToSchedule}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-700 dark:bg-slate-800 dark:text-emerald-300 transition cursor-pointer"
            >
              ← Đổi lại lịch
            </button>
          </div>
        </div>

        {/* 2. Chọn mẫu thư mời */}
        <div>
          <label className="block text-xs font-bold text-stone-700 dark:text-slate-300 mb-1.5">
            Mẫu thư mời:
          </label>
          <select
            aria-label="Chọn mẫu thư mời"
            value={selectedTemplateId}
            onChange={(e) => onChangeTemplateId(e.target.value)}
            disabled={loadingTemplates}
            className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} {tpl.is_default ? '★ (Mặc định)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* 3. Người nhận & Tiêu đề */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-slate-300 mb-1.5">
              Email người nhận:
            </label>
            <input
              type="email"
              value={recipient}
              onChange={(e) => onChangeRecipient(e.target.value)}
              placeholder="candidate@example.com"
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-slate-300 mb-1.5">
              Tiêu đề email:
            </label>
            {emailViewMode === 'edit' ? (
              <div key="subject-edit">
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => onChangeSubject(e.target.value)}
                  placeholder="Thư mời phỏng vấn..."
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 font-mono"
                />
                {/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/.test(subject) && (
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-stone-500 dark:text-slate-400">
                    <span className="font-medium text-stone-400">Thẻ biến:</span>
                    {renderTemplateBadges(subject)}
                  </div>
                )}
              </div>
            ) : (
              <div
                key="subject-preview"
                className="w-full rounded-xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/30 px-3 py-2.5 text-xs font-bold text-emerald-950 dark:text-emerald-100"
              >
                {interpolateVariables(subject, resolvedVariables)}
              </div>
            )}
          </div>
        </div>

        {/* 4. Nội dung email & Chế độ xem trước */}
        <div className="flex flex-col space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-stone-700 dark:text-slate-300">
                Nội dung thư mời:
              </label>
              {/* View Mode Toggle: Soạn thảo (Thẻ biến) vs Xem trước (Điền dữ liệu) */}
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
                  Soạn thảo (Thẻ biến)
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
                  <span>Xem trước (Điền dữ liệu)</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                </button>
              </div>
            </div>

            {emailViewMode === 'edit' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onQuickFillGoogleMeet}
                  className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                >
                  + Chèn Google Meet
                </button>
                <span className="text-stone-300 dark:text-slate-600">|</span>
                <button
                  type="button"
                  onClick={onQuickFillOffice}
                  className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                >
                  + Chèn địa chỉ VP
                </button>
                <span className="text-stone-300 dark:text-slate-600">|</span>
                <button
                  type="button"
                  onClick={onFillAllData}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                  title="Thay thế toàn bộ biến bằng dữ liệu thật vào khung soạn thảo"
                >
                  + Điền sẵn dữ liệu
                </button>
              </div>
            )}
          </div>

          {/* Mode 1: Soạn thảo với Badge trực tiếp */}
          {emailViewMode === 'edit' ? (
            <div key="email-edit-mode" className="flex flex-col space-y-2">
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
                className="w-full min-h-[220px] max-h-[380px] rounded-xl border border-stone-200 bg-white p-3.5 text-xs leading-relaxed text-stone-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 overflow-y-auto whitespace-pre-wrap font-sans"
              />
              {/* Quick Variable Insert Chips */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1">
                <span className="text-[11px] font-medium text-stone-400">
                  Chèn nhanh biến:
                </span>
                {QUICK_VARIABLES.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => onInsertVariable(v.key, v.label)}
                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 hover:bg-emerald-50 text-stone-600 hover:text-emerald-700 border border-stone-200 hover:border-emerald-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 transition cursor-pointer"
                  >
                    + {v.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <EmailPreviewPanel
              senderText={`${resolvedVariables.company_name} <${resolvedVariables.company_email || 'recruitment@smart-recruitment.vn'}>`}
              recipientText={`${resolvedVariables.candidate_name} <${recipient || 'Chưa có email'}>`}
              subject={subject}
              body={body}
              resolvedVariables={resolvedVariables}
              showPreviewBadge
              hintText="* Phần nền xanh nhạt được điền tự động từ hồ sơ và lịch hẹn."
              onEditClick={() => onChangeEmailViewMode('edit')}
              bodyHeightClassName="min-h-[200px] max-h-[360px]"
            />
          )}
        </div>
      </div>

      {/* 5. Footer Buttons */}
      <div className="shrink-0 flex items-center justify-between border-t border-stone-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-[#0B0F17]">
        <button
          type="button"
          onClick={onBackToSchedule}
          className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          ← Quay lại chọn lịch
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Để sau
          </button>
          <button
            type="button"
            disabled={isSendingEmail}
            onClick={onSendEmail}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-500 active:scale-95 transition cursor-pointer disabled:opacity-50"
          >
            {isSendingEmail ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Đang gửi thư mời...
              </>
            ) : (
              <>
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
                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
                Gửi thư mời phỏng vấn
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
