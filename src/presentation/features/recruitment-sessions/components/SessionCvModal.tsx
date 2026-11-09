import { type FC } from 'react'
import {
  type RecruitmentSession,
  type SessionCvItem,
} from '@/domain/models/RecruitmentSession'
import { parseCandidateInfo } from '../helpers'

interface SessionCvModalProps {
  cvModalItem: SessionCvItem | null
  activeSession: RecruitmentSession | null
  cvModalView: 'info' | 'file'
  loadingCvFile: boolean
  cvFileUrl: string | null
  cvFileError: string | null
  onClose: () => void
  onSelectCvView: (view: 'info' | 'file') => void
  onDownloadCv: () => void
  onLoadSessionCvFile: (sessionId: string, cvId: string) => void
  onApproveCv: (cv: SessionCvItem) => void
  onRejectCv: (cv: SessionCvItem) => void
}

export const SessionCvModal: FC<SessionCvModalProps> = ({
  cvModalItem,
  activeSession,
  cvModalView,
  loadingCvFile,
  cvFileUrl,
  cvFileError,
  onClose,
  onSelectCvView,
  onDownloadCv,
  onLoadSessionCvFile,
  onApproveCv,
  onRejectCv,
}) => {
  if (!cvModalItem) return null

  const parsed = parseCandidateInfo(cvModalItem, activeSession?.jd_level)
  const modalCandidateName = parsed.displayName
  const modalEmail = parsed.contactSubtitle

  return (
    <div className="rs-modal-backdrop" onClick={onClose}>
      <div
        className="rs-modal-dialog"
        style={{
          maxWidth: cvModalView === 'file' ? '860px' : '640px',
          transition: 'max-width 0.2s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rs-modal-header">
          <div>
            <h2>{modalCandidateName}</h2>
            <div
              style={{
                fontSize: '12px',
                color: '#64748b',
                marginTop: '2px',
              }}
            >
              {activeSession?.jd_role || cvModalItem.title} • #
              {activeSession?.intake_code || ''}
            </div>
          </div>
          <button
            type="button"
            className="rs-modal-close-btn"
            onClick={onClose}
          >
            &times;
          </button>
        </div>
        <div
          className="rs-modal-body"
          style={{ maxHeight: '76vh', overflowY: 'auto' }}
        >
          {/* 2-option View Switcher: Xem thông tin vs Xem file CV */}
          <div className="inline-flex bg-slate-100 dark:bg-[#0E1522] p-1 rounded-xl mb-4 gap-1 border border-slate-200/80 dark:border-[#222E42]">
            <button
              type="button"
              onClick={() => onSelectCvView('info')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                cvModalView === 'info'
                  ? 'bg-white dark:bg-[#1C2638] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Xem thông tin ứng viên
            </button>
            <button
              type="button"
              onClick={() => onSelectCvView('file')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                cvModalView === 'file'
                  ? 'bg-white dark:bg-[#1C2638] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Xem file CV gốc (PDF/DOCX)
            </button>
          </div>

          {cvModalView === 'file' ? (
            loadingCvFile ? (
              <div
                style={{
                  padding: '48px 20px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '13.5px',
                }}
              >
                ⏳ Đang tải file CV từ lưu trữ S3...
              </div>
            ) : cvFileError ? (
              <div
                style={{
                  padding: '16px 20px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '10px',
                  color: '#991b1b',
                  fontSize: '13px',
                  lineHeight: 1.6,
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    marginBottom: '6px',
                    fontSize: '13.5px',
                  }}
                >
                  ⚠️ Không thể tải file từ S3
                </div>
                <div>{cvFileError}</div>
                <div style={{ marginTop: '12px' }}>
                  <button
                    type="button"
                    className="rs-btn rs-btn-secondary"
                    style={{ fontSize: '12px', padding: '5px 12px' }}
                    onClick={() => {
                      if (activeSession && cvModalItem) {
                        onLoadSessionCvFile(
                          activeSession.id,
                          cvModalItem.id,
                        )
                      }
                    }}
                  >
                    🔄 Thử tải lại
                  </button>
                </div>
              </div>
            ) : cvFileUrl ? (
              <div>
                {cvModalItem.file_name?.toLowerCase().endsWith('.pdf') ||
                (!cvModalItem.file_name?.toLowerCase().endsWith('.docx') &&
                  !cvModalItem.file_name?.toLowerCase().endsWith('.doc')) ? (
                  <iframe
                    title={`CV - ${cvModalItem.full_name}`}
                    src={`${cvFileUrl}#toolbar=0&navpanes=0&view=FitH`}
                    style={{
                      width: '100%',
                      height: '62vh',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      background: '#f8fafc',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      padding: '36px 20px',
                      textAlign: 'center',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                    }}
                  >
                    <div style={{ fontSize: '36px', marginBottom: '10px' }}>
                      📝
                    </div>
                    <div
                      style={{
                        fontWeight: 600,
                        color: '#1e293b',
                        marginBottom: '6px',
                      }}
                    >
                      {cvModalItem.file_name || 'Candidate_CV.docx'}
                    </div>
                    <p
                      style={{
                        fontSize: '13px',
                        color: '#64748b',
                        maxWidth: '440px',
                        margin: '0 auto 16px',
                      }}
                    >
                      File ở định dạng Word (.doc/.docx). Trình duyệt không
                      hỗ trợ xem nhúng trực tiếp, bạn có thể tải file về để xem
                      nội dung đầy đủ.
                    </p>
                    <button
                      type="button"
                      className="rs-btn rs-btn-primary"
                      onClick={onDownloadCv}
                    >
                      ↓ Tải file Word về máy
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  padding: '36px 20px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '13.5px',
                }}
              >
                Chưa có file xem trước. Nhấn vào nút bên dưới để tải file.
                <div style={{ marginTop: '12px' }}>
                  <button
                    type="button"
                    className="rs-btn rs-btn-primary"
                    onClick={() => {
                      if (activeSession && cvModalItem) {
                        onLoadSessionCvFile(
                          activeSession.id,
                          cvModalItem.id,
                        )
                      }
                    }}
                  >
                    Tải file CV từ S3
                  </button>
                </div>
              </div>
            )
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#0E1522] p-3.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold uppercase mb-1">
                    Liên hệ
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white text-xs">
                    {modalEmail}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {cvModalItem.phone || '--'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#0E1522] p-3.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold uppercase mb-1">
                    Trạng thái & Kinh nghiệm
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rs-cv-status-tag ${cvModalItem.status.toLowerCase()}`}
                    >
                      {cvModalItem.status_label}
                    </span>
                    <span className="font-semibold text-xs text-slate-700 dark:text-slate-200">
                      {parsed.experience}
                    </span>
                  </div>
                </div>
              </div>

              {/* Education */}
              <div className="mb-4">
                <div className="text-[11.5px] font-semibold text-slate-600 dark:text-slate-400 uppercase mb-1.5">
                  Học vấn
                </div>
                <div className="text-xs text-slate-900 dark:text-slate-100 font-medium">
                  {cvModalItem.education ||
                    'Đại học chuyên ngành Công nghệ thông tin'}
                </div>
              </div>

              {/* Skills */}
              <div className="mb-4">
                <div className="text-[11.5px] font-semibold text-slate-600 dark:text-slate-400 uppercase mb-1.5">
                  Kỹ năng trích xuất
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(cvModalItem.skills || []).map((sk, idx) => (
                    <span
                      key={`${sk}-${idx}`}
                      className="rs-skill-pill"
                      style={{
                        fontSize: '11.5px',
                        padding: '3px 10px',
                      }}
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              {/* Summary */}
              <div className="mb-4">
                <div className="text-[11.5px] font-semibold text-slate-600 dark:text-slate-400 uppercase mb-1.5">
                  Tóm tắt năng lực
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-[#0E1522] border border-slate-200 dark:border-[#222E42] p-3 rounded-lg">
                  {cvModalItem.summary ||
                    'Ứng viên có kinh nghiệm chuyên môn phù hợp với vị trí tuyển dụng.'}
                </div>
              </div>

              {/* Attached File */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#0E1522] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span style={{ fontSize: '22px' }}>📄</span>
                  <div>
                    <div className="font-semibold text-xs text-slate-900 dark:text-white">
                      {cvModalItem.file_name || 'CV_Candidate.pdf'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Đã trích xuất thông tin tự động
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#222E42] bg-white dark:bg-[#182235] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1C2638] transition"
                  onClick={() => onSelectCvView('file')}
                >
                  <span>👁️ Xem file gốc</span>
                </button>
              </div>
            </>
          )}
        </div>
        <div
          className="rs-modal-footer"
          style={{ justifyContent: 'space-between' }}
        >
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="rs-btn rs-btn-secondary"
              onClick={onClose}
            >
              Đóng
            </button>
            <button
              type="button"
              className="rs-btn rs-btn-secondary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
              disabled={loadingCvFile}
              onClick={onDownloadCv}
            >
              {loadingCvFile ? 'Đang tải...' : '↓ Tải CV về máy'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="rs-btn-cv-reject"
              onClick={() => {
                const target = cvModalItem
                onClose()
                onRejectCv(target)
              }}
            >
              Từ chối
            </button>
            <button
              type="button"
              className="rs-btn-cv-approve"
              onClick={() => {
                const target = cvModalItem
                onClose()
                onApproveCv(target)
              }}
            >
              Duyệt hồ sơ
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

