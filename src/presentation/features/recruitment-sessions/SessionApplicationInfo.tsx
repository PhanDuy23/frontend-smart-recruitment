import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  recruitmentSessionsApi,
  type RecruitmentSession,
} from '@/infrastructure/services/recruitmentSessionsApi'
import { hmJdError } from '@/infrastructure/services/hmJdApi'
import './application-info.css'

export function applicationInstructions(session: RecruitmentSession) {
  const deadline = session.application_deadline
    ? new Date(session.application_deadline).toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
      }) + ' (giờ Việt Nam)'
    : 'Theo thông báo tuyển dụng'
  return `Ứng tuyển ${session.jd_role || 'vị trí tuyển dụng'}\nGửi CV PDF/DOCX tới: ${session.application_email}\nTiêu đề: Ứng tuyển [${session.intake_code}] - Họ tên\nHạn nhận CV: ${deadline}`
}

export default function SessionApplicationInfo({
  session,
}: {
  session: RecruitmentSession
}) {
  const [notice, setNotice] = useState('')
  const [pdfUrl, setPdfUrl] = useState('')
  const deadline = session.application_deadline
    ? new Date(session.application_deadline).getTime()
    : Infinity
  const accepting = session.status === 'OPEN' && deadline > Date.now()
  const preview = useMutation({
    mutationFn: () => recruitmentSessionsApi.publicationPdf(session.id),
    retry: false,
    onSuccess: (blob) => setPdfUrl(URL.createObjectURL(blob)),
  })
  useEffect(
    () => () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    },
    [pdfUrl],
  )
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setNotice('Đã sao chép.')
    } catch {
      setNotice(
        'Không sao chép tự động được. Bạn có thể chọn địa chỉ email bên dưới để sao chép.',
      )
    }
  }
  const email = session.application_email
  return (
    <section className="rs-application-info" aria-label="Thông tin nhận CV">
      <div className="rs-application-heading">
        <div>
          <h3>Thông tin đăng tuyển</h3>
          <p>Email này thuộc riêng phiên, giữ nguyên khi đổi HR phụ trách.</p>
        </div>
        <span>{accepting ? 'Đang nhận hồ sơ' : 'Đã ngừng nhận hồ sơ'}</span>
      </div>
      {!email ? (
        <p role="status">
          Phiên chưa có email nhận CV. Liên hệ HR Manager để cập nhật cấu hình.
        </p>
      ) : (
        <>
          <label>
            Email nhận CV
            <input
              aria-label="Email nhận CV của phiên"
              value={email}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
          <div className="rs-application-actions">
            <button
              className="ws-button secondary"
              type="button"
              onClick={() => void copy(email)}
            >
              Sao chép email
            </button>
            {accepting && (
              <>
                <button
                  className="ws-button secondary"
                  type="button"
                  onClick={() => void copy(applicationInstructions(session))}
                >
                  Sao chép hướng dẫn ứng tuyển
                </button>
                <a
                  className="ws-button secondary"
                  href={`mailto:${email}?subject=${encodeURIComponent(`Ứng tuyển [${session.intake_code}] - Họ tên`)}`}
                >
                  Ứng tuyển qua email ↗
                </a>
                <button
                  className="ws-button"
                  type="button"
                  disabled={preview.isPending}
                  onClick={() => preview.mutate()}
                >
                  {preview.isPending
                    ? 'Đang tạo PDF...'
                    : 'Xem trước / xuất JD của phiên'}
                </button>
              </>
            )}
          </div>
          {!accepting && (
            <p>
              CV gửi mới sẽ chờ HR Manager điều phối. Không dùng email của phiên
              này cho bài đăng tuyển mới.
            </p>
          )}
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {preview.error && <p role="alert">{hmJdError(preview.error)}</p>}
      {pdfUrl && (
        <div className="rs-publication-preview">
          <div className="rs-application-actions">
            <strong>Bản JD đăng tuyển — {session.intake_code}</strong>
            <a
              className="ws-button secondary"
              href={pdfUrl}
              download={`JD-${session.intake_code}.pdf`}
            >
              Tải PDF
            </a>
            <button
              type="button"
              className="ws-button secondary"
              onClick={() => setPdfUrl('')}
            >
              Đóng bản xem trước
            </button>
          </div>
          <p>
            Bản tải xuống chính là tài liệu đang xem, gồm email nhận CV và hạn
            ứng tuyển của phiên.
          </p>
          <iframe title="JD đăng tuyển của phiên" src={pdfUrl} />
        </div>
      )}
    </section>
  )
}
