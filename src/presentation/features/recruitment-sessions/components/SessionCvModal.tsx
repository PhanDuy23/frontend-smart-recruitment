import { type FC } from 'react'
import {
  type RecruitmentSession,
  type SessionCvItem,
} from '@/domain/models/RecruitmentSession'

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
            <h2>{cvModalItem.full_name}</h2>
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
          <div
            style={{
              display: 'inline-flex',
              background: '#f1f5f9',
              padding: '4px',
              borderRadius: '10px',
              marginBottom: '18px',
              gap: '4px',
            }}
          >
            <button
              type="button"
              onClick={() => onSelectCvView('info')}
              style={{
                padding: '7px 16px',
                borderRadius: '7px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                background: cvModalView === 'info' ? '#ffffff' : 'transparent',
                color: cvModalView === 'info' ? '#0f172a' : '#64748b',
                boxShadow:
                  cvModalView === 'info'
                    ? '0 1px 2px rgba(15, 23, 42, 0.08)'
                    : 'none',
                transition: 'all 0.15s',
              }}
            >
              Xem thông tin ứng viên
            </button>
            <button
              type="button"
              onClick={() => onSelectCvView('file')}
              style={{
                padding: '7px 16px',
                borderRadius: '7px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                background: cvModalView === 'file' ? '#ffffff' : 'transparent',
                color: cvModalView === 'file' ? '#0f172a' : '#64748b',
                boxShadow:
                  cvModalView === 'file'
                    ? '0 1px 2px rgba(15, 23, 42, 0.08)'
                    : 'none',
                transition: 'all 0.15s',
              }}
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
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '11px',
                      color: '#64748b',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      marginBottom: '4px',
                    }}
                  >
                    Liên hệ
                  </div>
                  <div
                    style={{
                      fontWeight: 600,
                      color: '#1e293b',
                      fontSize: '13px',
                    }}
                  >
                    {cvModalItem.email || '--'}
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: '#64748b',
                      marginTop: '2px',
                    }}
                  >
                    {cvModalItem.phone || '--'}
                  </div>
                </div>

                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                  }}
                >
                  <div
                    style={{
                      fontSize: '11px',
                      color: '#64748b',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      marginBottom: '4px',
                    }}
                  >
                    Trạng thái & Kinh nghiệm
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span
                      className={`rs-cv-status-tag ${cvModalItem.status.toLowerCase()}`}
                    >
                      {cvModalItem.status_label}
                    </span>
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: '13px',
                        color: '#334155',
                      }}
                    >
                      {cvModalItem.experience_label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Education */}
              <div style={{ marginBottom: '16px' }}>
                <div
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    color: '#475569',
                    textTransform: 'uppercase',
                    marginBottom: '6px',
                  }}
                >
                  Học vấn
                </div>
                <div
                  style={{
                    fontSize: '13px',
                    color: '#1e293b',
                    fontWeight: 500,
                  }}
                >
                  {cvModalItem.education ||
                    'Đại học chuyên ngành Công nghệ thông tin'}
                </div>
              </div>

              {/* Skills */}
              <div style={{ marginBottom: '16px' }}>
                <div
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    color: '#475569',
                    textTransform: 'uppercase',
                    marginBottom: '6px',
                  }}
                >
                  Kỹ năng trích xuất
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                  }}
                >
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
              <div style={{ marginBottom: '16px' }}>
                <div
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    color: '#475569',
                    textTransform: 'uppercase',
                    marginBottom: '6px',
                  }}
                >
                  Tóm tắt năng lực
                </div>
                <div
                  style={{
                    fontSize: '13px',
                    color: '#334155',
                    lineHeight: 1.6,
                    background: '#fdfdfd',
                    border: '1px solid #f1f5f9',
                    padding: '12px',
                    borderRadius: '8px',
                  }}
                >
                  {cvModalItem.summary ||
                    'Ứng viên có kinh nghiệm chuyên môn phù hợp với vị trí tuyển dụng.'}
                </div>
              </div>

              {/* Attached File */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '10px 14px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <span style={{ fontSize: '22px' }}>📄</span>
                  <div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: '12.5px',
                        color: '#1e293b',
                      }}
                    >
                      {cvModalItem.file_name || 'CV_Candidate.pdf'}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>
                      Đã trích xuất thông tin tự động
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="rs-btn rs-btn-secondary"
                  style={{
                    fontSize: '12px',
                    padding: '6px 12px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    background: '#ffffff',
                  }}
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

