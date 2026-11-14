import { type FC } from 'react'
import {
  type RecruitmentSession,
  type SessionJdDetail,
} from '@/domain/models/RecruitmentSession'
import { formatExperienceYears } from '@/shared/experience'

interface SessionJdModalProps {
  jdModalSession: RecruitmentSession | null
  jdModalData: SessionJdDetail | null
  loadingJdModal: boolean
  jdModalView: 'info' | 'file'
  loadingJdPdf: boolean
  jdPdfUrl: string | null
  onClose: () => void
  onSelectJdView: (view: 'info' | 'file') => void
  onDownloadJdPdf: () => void
}

export const SessionJdModal: FC<SessionJdModalProps> = ({
  jdModalSession,
  jdModalData,
  loadingJdModal,
  jdModalView,
  loadingJdPdf,
  jdPdfUrl,
  onClose,
  onSelectJdView,
  onDownloadJdPdf,
}) => {
  if (!jdModalSession) return null

  return (
    <div className="rs-modal-backdrop" onClick={onClose}>
      <div
        className="rs-modal-dialog"
        style={{ maxWidth: '820px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rs-modal-header">
          <div>
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: '#059669',
                textTransform: 'uppercase',
                marginBottom: '4px',
              }}
            >
              Mô tả công việc (Job Description)
            </div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>
                {jdModalData?.role ||
                  jdModalSession.jd_role ||
                  'Vị trí tuyển dụng'}
              </span>
              {(jdModalData?.level || jdModalSession.jd_level) && (
                <span className="rs-card-level-tag">
                  {jdModalData?.level || jdModalSession.jd_level}
                </span>
              )}
            </h2>
            <div
              style={{
                fontSize: '12px',
                color: '#64748b',
                marginTop: '4px',
              }}
            >
              Phiên tuyển dụng:{' '}
              <code className="rs-card-code">
                #{jdModalSession.intake_code || 'no-code'}
              </code>{' '}
              • Quản lý chuyên môn:{' '}
              <strong>
                {jdModalSession.hiring_manager_name || '--'}
              </strong>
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
          style={{ maxHeight: '78vh', overflowY: 'auto' }}
        >
          {/* 2-option View Switcher: Xem thông tin vs Xem file JD */}
          <div
            style={{
              display: 'inline-flex',
              background: '#f1f5f9',
              padding: '4px',
              borderRadius: '10px',
              marginBottom: '18px',
              gap: '4px',
            }}
            role="group"
            aria-label="Chế độ xem JD"
          >
            <button
              type="button"
              onClick={() => onSelectJdView('info')}
              style={{
                padding: '7px 16px',
                borderRadius: '7px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                background:
                  jdModalView === 'info' ? '#ffffff' : 'transparent',
                color: jdModalView === 'info' ? '#0f172a' : '#64748b',
                boxShadow:
                  jdModalView === 'info'
                    ? '0 1px 2px rgba(15, 23, 42, 0.08)'
                    : 'none',
                transition: 'all 0.15s',
              }}
            >
              Xem thông tin JD
            </button>
            <button
              type="button"
              onClick={() => onSelectJdView('file')}
              style={{
                padding: '7px 16px',
                borderRadius: '7px',
                border: 'none',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                background:
                  jdModalView === 'file' ? '#ffffff' : 'transparent',
                color: jdModalView === 'file' ? '#0f172a' : '#64748b',
                boxShadow:
                  jdModalView === 'file'
                    ? '0 1px 2px rgba(15, 23, 42, 0.08)'
                    : 'none',
                transition: 'all 0.15s',
              }}
            >
              Xem file JD (PDF)
            </button>
          </div>

          {jdModalView === 'file' ? (
            loadingJdPdf ? (
              <div
                style={{
                  padding: '48px 20px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '13.5px',
                }}
              >
                ⏳ Đang tạo bản xem trước file PDF...
              </div>
            ) : jdPdfUrl ? (
              <div>
                <iframe
                  title="Bản JD PDF hoàn thiện"
                  src={`${jdPdfUrl}#toolbar=0&navpanes=0&view=FitH`}
                  style={{
                    width: '100%',
                    height: '62vh',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    background: '#f8fafc',
                  }}
                />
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
                Không thể hiển thị bản xem trước PDF. Bạn có thể chuyển sang
                tab &ldquo;Xem thông tin JD&rdquo;.
              </div>
            )
          ) : loadingJdModal ? (
            <div
              style={{
                padding: '36px 20px',
                textAlign: 'center',
                color: '#64748b',
                fontSize: '13.5px',
              }}
            >
              ⏳ Đang tải nội dung mô tả công việc (JD)...
            </div>
          ) : (
            <>
              {/* Quick Facts Grid */}
              <div
                className="rs-detail-grid"
                style={{ marginBottom: '20px' }}
              >
                <div className="rs-detail-item">
                  <div className="rs-detail-label">Kinh nghiệm tối thiểu</div>
                  <div className="rs-detail-val">
                    {formatExperienceYears(
                      jdModalData?.min_experience_months,
                      'Không yêu cầu cụ thể',
                    )}
                  </div>
                </div>
                <div className="rs-detail-item">
                  <div className="rs-detail-label">Loại hình công việc</div>
                  <div className="rs-detail-val">
                    {jdModalData?.employment_type === 'FULL_TIME'
                      ? 'Toàn thời gian'
                      : jdModalData?.employment_type === 'PART_TIME'
                        ? 'Bán thời gian'
                        : jdModalData?.employment_type === 'INTERNSHIP'
                          ? 'Thực tập'
                          : jdModalData?.employment_type === 'CONTRACT'
                            ? 'Hợp đồng'
                            : jdModalData?.employment_type === 'FREELANCE'
                              ? 'Cộng tác tự do'
                              : jdModalData?.employment_type || '--'}
                  </div>
                </div>
                <div className="rs-detail-item">
                  <div className="rs-detail-label">Hình thức làm việc</div>
                  <div className="rs-detail-val">
                    {jdModalData?.work_mode === 'ONSITE'
                      ? 'Tại văn phòng (Onsite)'
                      : jdModalData?.work_mode === 'HYBRID'
                        ? 'Kết hợp (Hybrid)'
                        : jdModalData?.work_mode === 'REMOTE'
                          ? 'Từ xa (Remote)'
                          : jdModalData?.work_mode || '--'}
                  </div>
                </div>
                <div className="rs-detail-item">
                  <div className="rs-detail-label">Địa điểm làm việc</div>
                  <div className="rs-detail-val">
                    {jdModalData?.work_location || 'Theo sắp xếp công ty'}
                  </div>
                </div>
              </div>

              {/* 1. Description */}
              <div style={{ marginBottom: '18px' }}>
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#334155',
                    textTransform: 'uppercase',
                    marginBottom: '6px',
                  }}
                >
                  1. Nhiệm vụ & Trách nhiệm
                </div>
                <div
                  style={{
                    fontSize: '13.5px',
                    color: '#1e293b',
                    lineHeight: 1.65,
                    whiteSpace: 'pre-line',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                  }}
                >
                  {jdModalData?.description || 'Chưa cập nhật mô tả công việc.'}
                </div>
              </div>

              {/* 2. Skills */}
              <div style={{ marginBottom: '18px' }}>
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#334155',
                    textTransform: 'uppercase',
                    marginBottom: '8px',
                  }}
                >
                  2. Kỹ năng chuyên môn cần có
                </div>
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}
                >
                  {(
                    jdModalData?.skills ||
                    jdModalSession.jd_skills ||
                    []
                  ).map((sk, idx) => (
                    <span
                      key={`${sk}-${idx}`}
                      className="rs-skill-pill"
                      style={{ fontSize: '12px', padding: '4px 10px' }}
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              {/* 3. Required Experience */}
              <div style={{ marginBottom: '18px' }}>
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#334155',
                    textTransform: 'uppercase',
                    marginBottom: '6px',
                  }}
                >
                  3. Yêu cầu kinh nghiệm
                </div>
                <div
                  style={{
                    fontSize: '13.5px',
                    color: '#1e293b',
                    lineHeight: 1.65,
                    whiteSpace: 'pre-line',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                  }}
                >
                  {jdModalData?.required_experience ||
                    'Chưa cập nhật yêu cầu kinh nghiệm.'}
                </div>
              </div>

              {/* 4. Benefits */}
              {jdModalData?.benefits && (
                <div style={{ marginBottom: '18px' }}>
                  <div
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#334155',
                      textTransform: 'uppercase',
                      marginBottom: '6px',
                    }}
                  >
                    4. Quyền lợi & Đãi ngộ
                  </div>
                  <div
                    style={{
                      fontSize: '13.5px',
                      color: '#1e293b',
                      lineHeight: 1.65,
                      whiteSpace: 'pre-line',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '12px 14px',
                    }}
                  >
                    {jdModalData.benefits}
                  </div>
                </div>
              )}

              {/* 5. Contact & Application Instructions */}
              {(jdModalData?.contact_email ||
                jdModalData?.contact_phone ||
                jdModalData?.application_instructions) && (
                <div>
                  <div
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#334155',
                      textTransform: 'uppercase',
                      marginBottom: '6px',
                    }}
                  >
                    5. Liên hệ & Hướng dẫn ứng tuyển
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      color: '#334155',
                      lineHeight: 1.6,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '12px 14px',
                    }}
                  >
                    {jdModalData.contact_email && (
                      <div>
                        <strong>Email nhận hồ sơ:</strong>{' '}
                        {jdModalData.contact_email}
                      </div>
                    )}
                    {jdModalData.contact_phone && (
                      <div>
                        <strong>Điện thoại liên hệ:</strong>{' '}
                        {jdModalData.contact_phone}
                      </div>
                    )}
                    {jdModalData.application_instructions && (
                      <div
                        style={{
                          marginTop: '6px',
                          whiteSpace: 'pre-line',
                        }}
                      >
                        {jdModalData.application_instructions}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div
          className="rs-modal-footer"
          style={{ justifyContent: 'space-between' }}
        >
          <button
            type="button"
            className="rs-btn rs-btn-primary"
            disabled={loadingJdPdf}
            onClick={onDownloadJdPdf}
          >
            {loadingJdPdf ? 'Đang tạo PDF...' : '↓ Xuất PDF'}
          </button>
          <button
            type="button"
            className="rs-btn rs-btn-secondary"
            onClick={onClose}
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  )
}

