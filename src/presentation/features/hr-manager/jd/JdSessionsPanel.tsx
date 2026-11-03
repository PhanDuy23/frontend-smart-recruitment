import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { recruitmentSessionsApi } from '@/infrastructure/services/recruitmentSessionsApi'
import { hmJdError } from '@/infrastructure/services/hmJdApi'

export default function JdSessionsPanel({
  jdId,
  canOpen,
  onOpen,
}: {
  jdId: string
  canOpen: boolean
  onOpen: () => void
}) {
  const [page, setPage] = useState(1)
  const cache = useQueryClient()
  const query = useQuery({
    queryKey: ['jd-sessions', jdId, page],
    queryFn: ({ signal }) =>
      recruitmentSessionsApi.list({ jd_id: jdId, page, page_size: 10 }, signal),
    retry: false,
  })
  const close = useMutation({
    mutationFn: (id: string) => recruitmentSessionsApi.close(id),
    retry: false,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ['jd-sessions', jdId] })
      void cache.invalidateQueries({ queryKey: ['jd-session-summary'] })
      void cache.invalidateQueries({ queryKey: ['rs-options'] })
    },
  })
  return (
    <section className="jd-sessions-panel" aria-label="Phiên tuyển dụng của JD">
      <div className="jd-sessions-heading">
        <div>
          <h3>Các đợt tuyển cho JD này</h3>
          <p>Mỗi đợt có mã riêng, HR phụ trách và thời hạn nhận hồ sơ.</p>
        </div>
        {canOpen && (
          <button type="button" className="ws-button" onClick={onOpen}>
            Mở đợt mới
          </button>
        )}
      </div>
      {query.isLoading ? (
        <p role="status">Đang tải phiên tuyển dụng...</p>
      ) : query.error ? (
        <div className="jd-error" role="alert">
          {hmJdError(query.error)}{' '}
          <button type="button" onClick={() => void query.refetch()}>
            Thử lại
          </button>
        </div>
      ) : !query.data?.total ? (
        <div className="ws-empty">
          <h2>JD chưa có phiên tuyển dụng</h2>
          <p>Hoàn thiện JD, chọn HR và mở phiên để bắt đầu nhận hồ sơ.</p>
          {canOpen && (
            <button
              type="button"
              className="ws-button secondary"
              onClick={onOpen}
            >
              Thiết lập phiên
            </button>
          )}
        </div>
      ) : (
        <>
          {query.data.items.map((item) => (
            <article className="jd-session-row" key={item.id}>
              <div className="jd-session-row-heading">
                <strong>{item.intake_code || item.id}</strong>
                <span
                  className={`jd-status ${item.status === 'OPEN' ? 'completed' : 'draft'}`}
                >
                  {item.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}
                </span>
              </div>
              <dl>
                <div>
                  <dt>Email nhận CV</dt>
                  <dd>{item.application_email || 'Chưa cấu hình'}</dd>
                </div>
                <div>
                  <dt>HR phụ trách</dt>
                  <dd>{item.assigned_hr_name || 'Chưa phân công'}</dd>
                </div>
                <div>
                  <dt>Hạn nhận CV</dt>
                  <dd>
                    {item.application_deadline
                      ? new Date(item.application_deadline).toLocaleString(
                          'vi-VN',
                          {
                            timeZone: 'Asia/Ho_Chi_Minh',
                            dateStyle: 'short',
                            timeStyle: 'short',
                          },
                        )
                      : 'Chưa đặt hạn'}
                  </dd>
                </div>
                <div>
                  <dt>Hồ sơ</dt>
                  <dd>
                    {item.total_cv_count} CV · {item.pending_cv_count} chờ duyệt
                  </dd>
                </div>
              </dl>
              <div className="jd-session-row-actions">
                <Link
                  to="/recruitment-sessions"
                  search={{ sessionId: item.id }}
                  className="ws-button secondary"
                >
                  Xem hồ sơ trong phiên →
                </Link>
                {item.status === 'OPEN' && (
                  <button
                    type="button"
                    className="ws-text-link"
                    disabled={close.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          'Đóng phiên này? CV mới sẽ không được tự gắn vào phiên sau khi đóng.',
                        )
                      )
                        close.mutate(item.id)
                    }}
                  >
                    Đóng phiên
                  </button>
                )}
              </div>
            </article>
          ))}
          {query.data.total > 10 && (
            <div className="jd-pagination">
              <span>
                {query.data.total} phiên · Trang {page}
              </span>
              <button
                type="button"
                disabled={page === 1 || query.isFetching}
                onClick={() => setPage((p) => p - 1)}
              >
                Trước
              </button>
              <button
                type="button"
                disabled={page * 10 >= query.data.total || query.isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </button>
            </div>
          )}
        </>
      )}
      {close.error && (
        <p role="alert" className="jd-error">
          {hmJdError(close.error)}
        </p>
      )}
    </section>
  )
}
