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
            <h2 className="flex items-center gap-2">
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
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex flex-wrap items-center gap-1.5">
              <span>Phiên tuyển dụng:</span>
              <code className="rs-card-code">
                #{jdModalSession.intake_code || 'no-code'}
              </code>
              <span>•</span>
              <span>Quản lý chuyên môn:</span>
              <strong className="text-slate-700 dark:text-slate-200 font-semibold">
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
            className="inline-flex items-center gap-1 rounded-[10px] border border-slate-200/80 dark:border-[#222E42] bg-slate-100 dark:bg-[#0E1522] p-1 mb-[18px]"
            role="group"
            aria-label="Chế độ xem JD"
          >
            <button
              type="button"
              onClick={() => onSelectJdView('info')}
              className={`px-4 py-[7px] rounded-[7px] text-[13px] font-semibold transition cursor-pointer ${
                jdModalView === 'info'
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Xem thông tin JD
            </button>
            <button
              type="button"
              onClick={() => onSelectJdView('file')}
              className={`px-4 py-[7px] rounded-[7px] text-[13px] font-semibold transition cursor-pointer ${
                jdModalView === 'file'
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Xem file JD (PDF)
            </button>
          </div>

          {jdModalView === 'file' ? (
            loadingJdPdf ? (
              <div className="py-12 px-5 text-center text-slate-500 dark:text-slate-400 text-[13.5px]">
                Đang tạo bản xem trước file PDF...
              </div>
            ) : jdPdfUrl ? (
              <div>
                <iframe
                  title="Bản JD PDF hoàn thiện"
                  src={`${jdPdfUrl}#toolbar=0&navpanes=0&view=FitH`}
                  className="w-full h-[62vh] rounded-[10px] border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#0E1522]"
                />
              </div>
            ) : (
              <div className="py-9 px-5 text-center text-slate-500 dark:text-slate-400 text-[13.5px]">
                Không thể hiển thị bản xem trước PDF. Bạn có thể chuyển sang
                tab &ldquo;Xem thông tin JD&rdquo;.
              </div>
            )
          ) : loadingJdModal ? (
            <div className="py-9 px-5 text-center text-slate-500 dark:text-slate-400 text-[13.5px]">
              Đang tải nội dung mô tả công việc (JD)...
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
              <div className="mb-[18px]">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  1. Nhiệm vụ & Trách nhiệm
                </div>
                <div
                  className={`text-[13.5px] leading-relaxed whitespace-pre-line rounded-[10px] border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#0E1522] px-3.5 py-3 ${
                    jdModalData?.description
                      ? 'text-slate-800 dark:text-slate-200'
                      : 'text-slate-400 dark:text-slate-500 italic'
                  }`}
                >
                  {jdModalData?.description ? (
                    jdModalData.description
                  ) : (
                    <span>
                      Nội dung chi tiết có trong bản PDF.{' '}
                      <button
                        type="button"
                        onClick={() => onSelectJdView('file')}
                        className="not-italic font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Mở tab Xem file JD (PDF) ↗
                      </button>
                    </span>
                  )}
                </div>
              </div>

              {/* 2. Skills */}
              <div className="mb-[18px]">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-2">
                  2. Kỹ năng chuyên môn cần có
                </div>
                <div className="flex flex-wrap gap-1.5">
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
              {jdModalData?.required_experience && (
                <div className="mb-[18px]">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                    3. Yêu cầu kinh nghiệm
                  </div>
                  <div className="text-[13.5px] leading-relaxed whitespace-pre-line rounded-[10px] border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#0E1522] px-3.5 py-3 text-slate-800 dark:text-slate-200">
                    {jdModalData.required_experience}
                  </div>
                </div>
              )}

              {/* 4. Benefits */}
              {jdModalData?.benefits && (
                <div className="mb-[18px]">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                    4. Quyền lợi & Đãi ngộ
                  </div>
                  <div className="text-[13.5px] leading-relaxed whitespace-pre-line rounded-[10px] border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#0E1522] px-3.5 py-3 text-slate-800 dark:text-slate-200">
                    {jdModalData.benefits}
                  </div>
                </div>
              )}

              {/* 5. Contact & Application Instructions */}
              {(jdModalData?.contact_email ||
                jdModalData?.contact_phone ||
                jdModalData?.application_instructions) && (
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                    5. Liên hệ & Hướng dẫn ứng tuyển
                  </div>
                  <div className="text-[13px] leading-relaxed rounded-[10px] border border-slate-200 dark:border-[#222E42] bg-slate-50 dark:bg-[#0E1522] px-3.5 py-3 text-slate-700 dark:text-slate-300 space-y-1">
                    {jdModalData.contact_email && (
                      <div>
                        <strong className="text-slate-900 dark:text-slate-100 font-semibold">
                          Email nhận hồ sơ:
                        </strong>{' '}
                        {jdModalData.contact_email}
                      </div>
                    )}
                    {jdModalData.contact_phone && (
                      <div>
                        <strong className="text-slate-900 dark:text-slate-100 font-semibold">
                          Điện thoại liên hệ:
                        </strong>{' '}
                        {jdModalData.contact_phone}
                      </div>
                    )}
                    {jdModalData.application_instructions && (
                      <div className="pt-1 whitespace-pre-line">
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

