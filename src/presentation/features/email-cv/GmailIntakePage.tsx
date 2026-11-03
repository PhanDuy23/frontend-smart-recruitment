import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import {
  gmailApi,
  gmailError,
  intakeApi,
  type IntakeDecision,
  type IntakeStatus,
} from '@/infrastructure/services/gmailApi'
import './intake.css'

const labels: Record<IntakeStatus, string> = {
  UNCLASSIFIED: 'Chưa phân loại',
  UNASSIGNED: 'Chưa phân công',
  PENDING_REVIEW: 'Chờ kiểm tra',
  ACCEPTED: 'Đã tiếp nhận',
  INVALID: 'Không hợp lệ',
}
const reasonLabels: Record<string, string> = {
  RECIPIENT_ALIAS: 'Nhận diện từ địa chỉ email',
  SUBJECT_CODE: 'Nhận diện từ mã trong tiêu đề',
  RECIPIENT_SUBJECT_CONFLICT: 'Địa chỉ nhận và tiêu đề có mã khác nhau',
  AMBIGUOUS_RECIPIENT_OR_SUBJECT: 'Email có nhiều mã hoặc mã không hợp lệ',
  MISSING_CODE: 'Không có mã phiên tuyển dụng',
  UNKNOWN_CODE: 'Mã không khớp phiên tuyển dụng',
  SESSION_NOT_ACCEPTING: 'Phiên đã đóng, hết hạn hoặc JD chưa duyệt',
  NO_ACTIVE_HR: 'Phiên chưa có HR hợp lệ',
  NOT_ROUTED: 'CV nhận trước khi có chức năng phân loại',
  MANUAL_ASSIGNMENT: 'Đã gán phiên thủ công',
}
const date = (value: string) =>
  new Date(value).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  })
export default function GmailIntakePage() {
  const { user } = useAuth()
  if (user?.role?.name?.toLowerCase() !== 'hr_manager')
    return (
      <main className="ws-page">
        <h1 className="text-2xl font-bold">CV tiếp nhận</h1>
        <div className="ws-panel ws-empty">
          <h2>Chức năng dành cho HR Manager</h2>
          <p>Phân quyền hàng chờ cho từng HR sẽ được bổ sung sau.</p>
        </div>
      </main>
    )
  return <ManagerIntake />
}
function ManagerIntake() {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [draftSearch, setDraftSearch] = useState('')
  const [status, setStatus] = useState<IntakeStatus | ''>('')
  const [selected, setSelected] = useState<string | null>(null)
  const [batch, setBatch] = useState(10)
  const [notice, setNotice] = useState('')
  const [awaitingOAuth, setAwaitingOAuth] = useState(false)
  const popupTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const connection = useQuery({
    queryKey: ['gmail-connection'],
    queryFn: ({ signal }) => gmailApi.connection(signal),
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: awaitingOAuth ? 3000 : false,
    retry: false,
  })
  const queue = useQuery({
    queryKey: ['gmail-intake', { page, search, status }],
    queryFn: ({ signal }) =>
      intakeApi.list(
        { page, page_size: 20, search, ...(status ? { status } : {}) },
        signal,
      ),
    retry: false,
  })
  const sessions = useQuery({
    queryKey: ['gmail-intake-sessions'],
    queryFn: ({ signal }) => intakeApi.sessions(signal),
    retry: false,
  })
  const refresh = () => {
    void cache.invalidateQueries({ queryKey: ['gmail-intake'] })
    void connection.refetch()
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(draftSearch.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [draftSearch])
  useEffect(
    () => () => {
      if (popupTimer.current) clearInterval(popupTimer.current)
    },
    [],
  )
  const connect = useMutation({ mutationFn: gmailApi.start, retry: false })
  const sync = useMutation({
    mutationFn: (token?: string) => gmailApi.sync(batch, token),
    retry: false,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ['gmail-intake'] })
      setPage(1)
    },
    onError: () => {
      void connection.refetch()
      void cache.invalidateQueries({ queryKey: ['gmail-intake'] })
    },
  })
  const startConnection = async () => {
    if (connect.isPending) return
    const popup = window.open('about:blank', '_blank', 'width=620,height=760')
    if (!popup) {
      setNotice('Trình duyệt chặn cửa sổ Google. Cho phép popup rồi thử lại.')
      return
    }
    popup.opener = null
    setNotice('')
    try {
      const data = await connect.mutateAsync()
      const url = new URL(data.authorization_url)
      if (url.origin !== 'https://accounts.google.com')
        throw new Error('Invalid Google URL')
      popup.location.href = url.href
      setAwaitingOAuth(true)
      setNotice(
        'Hoàn tất cấp quyền trong cửa sổ Google rồi quay lại đây. Trạng thái kết nối sẽ tự cập nhật.',
      )
      if (popupTimer.current) clearInterval(popupTimer.current)
      const started = Date.now()
      popupTimer.current = setInterval(() => {
        if (popup.closed || Date.now() - started > 600000) {
          if (popupTimer.current) clearInterval(popupTimer.current)
          popupTimer.current = null
          setAwaitingOAuth(false)
          void connection.refetch()
        }
      }, 1000)
    } catch (error) {
      popup.close()
      setNotice(gmailError(error))
    }
  }
  useEffect(() => {
    if (
      awaitingOAuth &&
      connection.data?.connected &&
      !connection.data.requires_reconnect
    ) {
      setAwaitingOAuth(false)
      setNotice('')
      if (popupTimer.current) clearInterval(popupTimer.current)
      popupTimer.current = null
    }
  }, [awaitingOAuth, connection.data])
  const connected =
    connection.data?.connected && !connection.data.requires_reconnect
  return (
    <main className="ws-page intake-page">
      <div className="ws-page-heading">
        <div>
          <p className="ws-eyebrow">TIẾP NHẬN / GMAIL TUYỂN DỤNG</p>
          <h1>CV tiếp nhận</h1>
          <p>
            Kiểm tra hồ sơ mới, xác nhận phiên tuyển dụng và quyết định tiếp
            nhận.
          </p>
        </div>
        <button
          className="ws-button secondary"
          onClick={refresh}
          disabled={queue.isFetching || connection.isFetching}
        >
          ↻ Làm mới
        </button>
      </div>
      <section className="ws-panel intake-connection">
        <div className="intake-mail-icon">✉</div>
        <div className="intake-connection-info">
          <h2>
            Hộp thư tuyển dụng chung{' '}
            <span className={`intake-badge ${connected ? 'good' : 'warn'}`}>
              {connection.isLoading
                ? 'Đang kiểm tra...'
                : connection.isError
                  ? 'Chưa kiểm tra được'
                  : connected
                    ? 'Đã kết nối'
                    : connection.data?.requires_reconnect
                      ? 'Cần kết nối lại'
                      : 'Chưa kết nối'}
            </span>
          </h2>
          <p>
            {connection.data?.mailbox || 'Hộp thư được cấu hình tại backend'}
          </p>
          {connection.data && !connection.data.configured && (
            <p className="intake-error">
              Backend chưa cấu hình đầy đủ Gmail OAuth. Bổ sung cấu hình trước
              khi kết nối.
            </p>
          )}
          {connection.error && (
            <p className="intake-error" role="alert">
              {gmailError(connection.error)}
            </p>
          )}
        </div>
        {!connected && connection.data?.configured && !connection.isError && (
          <div className="intake-connection-actions">
            <button
              className="ws-button"
              onClick={() => void startConnection()}
              disabled={connect.isPending || sync.isPending || awaitingOAuth}
            >
              {connect.isPending || awaitingOAuth
                ? 'Đang kết nối...'
                : connection.data.requires_reconnect
                  ? 'Kết nối lại Gmail'
                  : 'Kết nối Gmail'}
            </button>
          </div>
        )}
      </section>
      {notice && (
        <div className="intake-info" role="status">
          {notice}
        </div>
      )}
      <section className="ws-panel intake-sync">
        <div>
          <h2>Nhận CV mới từ Gmail</h2>
          <p>
            PDF/DOCX được đưa vào hàng chờ. File đã nhập sẽ tự bỏ qua; chưa chạy
            trích xuất AI.
          </p>
        </div>
        <label>
          Số thư / đợt{' '}
          <select
            value={batch}
            disabled={sync.isPending || Boolean(sync.data?.next_page_token)}
            onChange={(e) => setBatch(Number(e.target.value))}
          >
            {[5, 10, 20, 50].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button
          className="ws-button"
          disabled={!connected || sync.isPending || connect.isPending}
          onClick={() => sync.mutate(undefined)}
        >
          {sync.isPending ? 'Đang nhận CV...' : 'Nhận CV mới'}
        </button>
        {sync.data?.next_page_token && (
          <button
            className="ws-button secondary"
            disabled={!connected || sync.isPending}
            onClick={() => sync.mutate(sync.data?.next_page_token || undefined)}
          >
            Đợt tiếp theo →
          </button>
        )}
      </section>
      {sync.error && (
        <div className="intake-error intake-alert" role="alert">
          {gmailError(sync.error)}
        </div>
      )}
      {sync.data && (
        <section className="ws-panel intake-sync-results" aria-live="polite">
          <div className="intake-summary">
            Kết quả đợt gần nhất:{' '}
            <strong>{sync.data.messages_scanned} thư đã quét</strong>
            <span>{sync.data.imported} file đã nhập</span>
            <span>{sync.data.skipped} file bỏ qua</span>
            <span>{sync.data.failed} lỗi</span>
          </div>
          {sync.data.items.some((i) => i.status !== 'imported') && (
            <details>
              <summary>Xem file bỏ qua / lỗi</summary>
              {sync.data.items
                .filter((i) => i.status !== 'imported')
                .map((item, index) => (
                  <p key={index}>
                    {item.filename || 'Email'} —{' '}
                    {item.status === 'failed' ? 'Lỗi' : 'Bỏ qua'}: {item.reason}
                  </p>
                ))}
            </details>
          )}
        </section>
      )}
      <section className="ws-panel intake-list">
        <div className="ws-table-toolbar">
          <label className="ws-search">
            ⌕
            <input
              aria-label="Tìm CV tiếp nhận"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Tìm tên file, người gửi, tiêu đề email..."
            />
          </label>
          <select
            aria-label="Lọc trạng thái tiếp nhận"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as IntakeStatus | '')
              setPage(1)
            }}
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(labels).map(([key, text]) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </select>
          <span>{queue.data?.total ?? 0} CV</span>
        </div>
        {queue.isLoading ? (
          <div className="ws-empty" role="status">
            Đang tải CV tiếp nhận...
          </div>
        ) : queue.error ? (
          <div className="ws-empty" role="alert">
            <h2>Không tải được hàng chờ</h2>
            <p>{gmailError(queue.error)}</p>
            <button
              className="ws-button secondary"
              onClick={() => void queue.refetch()}
            >
              Thử lại
            </button>
          </div>
        ) : !queue.data?.items.length ? (
          <div className="ws-empty">
            <span>▧</span>
            <h2>
              {search || status
                ? 'Không có CV phù hợp bộ lọc'
                : 'Chưa có CV tiếp nhận'}
            </h2>
            <p>
              {search || status
                ? 'Thử thay đổi từ khóa hoặc trạng thái.'
                : 'Kết nối Gmail và đồng bộ để nhận những CV đầu tiên.'}
            </p>
          </div>
        ) : (
          <>
            <div className="ws-table-scroll">
              <table className="ws-table">
                <thead>
                  <tr>
                    <th>CV / Người gửi</th>
                    <th>Phiên tuyển dụng</th>
                    <th>Trạng thái</th>
                    <th>Ngày nhận</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {queue.data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <button
                          className="intake-file-name"
                          onClick={() => setSelected(item.id)}
                        >
                          {item.filename}
                        </button>
                        <small>{item.sender}</small>
                        <small>{item.subject || '(Không có tiêu đề)'}</small>
                      </td>
                      <td>
                        {item.position || 'Chưa xác định'}
                        <small>
                          {item.intake_code
                            ? `[${item.intake_code.toUpperCase()}]`
                            : 'Cần kiểm tra và gán phiên'}
                        </small>
                      </td>
                      <td>
                        <span
                          className={`intake-badge ${item.intake_status === 'ACCEPTED' ? 'good' : item.intake_status === 'INVALID' ? 'bad' : 'warn'}`}
                        >
                          {labels[item.intake_status]}
                        </span>
                      </td>
                      <td>{date(item.imported_at)}</td>
                      <td>
                        <button
                          className="ws-text-link"
                          onClick={() => setSelected(item.id)}
                        >
                          Kiểm tra ↗
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="intake-pagination">
              <span>
                Trang {page} / {Math.max(1, Math.ceil(queue.data.total / 20))}
              </span>
              <button
                disabled={page === 1 || queue.isFetching}
                onClick={() => setPage((p) => p - 1)}
              >
                ← Trước
              </button>
              <button
                disabled={page * 20 >= queue.data.total || queue.isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau →
              </button>
            </div>
          </>
        )}
      </section>
      <p className="ws-demo-note">
        Tiếp nhận là xác nhận CV hợp lệ để xử lý tiếp, không phải quyết định
        tuyển ứng viên.
      </p>
      {selected && (
        <IntakeDetail
          key={selected}
          id={selected}
          sessions={sessions.data || []}
          sessionsError={sessions.error ? gmailError(sessions.error) : ''}
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  )
}

function IntakeDetail({
  id,
  sessions,
  sessionsError,
  onClose,
}: {
  id: string
  sessions: { id: string; position: string; intake_code: string | null }[]
  sessionsError: string
  onClose: () => void
}) {
  const cache = useQueryClient()
  const closeButton = useRef<HTMLButtonElement>(null)
  const [chosen, setChosen] = useState('')
  const [reason, setReason] = useState('')
  const [fileUrl, setFileUrl] = useState('')
  const [fileError, setFileError] = useState('')
  const [fileLoading, setFileLoading] = useState(false)
  const [saved, setSaved] = useState('')
  const detail = useQuery({
    queryKey: ['gmail-intake-detail', id],
    queryFn: ({ signal }) => intakeApi.detail(id, signal),
    retry: false,
  })
  const mutation = useMutation({
    mutationFn: (body: IntakeDecision) => intakeApi.decide(id, body),
    retry: false,
    onSuccess: (item) => {
      cache.setQueryData(['gmail-intake-detail', id], item)
      void cache.invalidateQueries({ queryKey: ['gmail-intake'] })
      setReason('')
      setSaved('Đã lưu thay đổi.')
    },
  })
  useEffect(() => {
    closeButton.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !mutation.isPending) onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose, mutation.isPending])
  useEffect(
    () => () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl)
    },
    [fileUrl],
  )
  const loadFile = async () => {
    if (fileLoading) return
    setFileLoading(true)
    setFileError('')
    try {
      const blob = await intakeApi.file(id)
      setFileUrl(URL.createObjectURL(blob))
    } catch (e) {
      setFileError(gmailError(e))
    } finally {
      setFileLoading(false)
    }
  }
  const item = detail.data
  const final =
    item?.intake_status === 'ACCEPTED' || item?.intake_status === 'INVALID'
  const submit = (action: IntakeDecision['action']) => {
    if (mutation.isPending) return
    setSaved('')
    mutation.mutate({
      action,
      reason,
      ...(action === 'assign' ? { session_id: chosen } : {}),
    })
  }
  return (
    <div
      className="intake-drawer-backdrop"
      onClick={() => {
        if (!mutation.isPending) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="intake-detail-title"
        className="intake-drawer"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Tab') {
            const nodes = e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled),a[href],input,select,textarea,[tabindex="0"]',
            )
            const first = nodes[0],
              last = nodes[nodes.length - 1]
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault()
              last?.focus()
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault()
              first?.focus()
            }
          }
        }}
      >
        <header>
          <div>
            <p className="ws-eyebrow">KIỂM TRA HỒ SƠ</p>
            <h2 id="intake-detail-title">
              {item?.filename || 'Chi tiết CV tiếp nhận'}
            </h2>
          </div>
          <button
            ref={closeButton}
            aria-label="Đóng chi tiết"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            ✕
          </button>
        </header>
        <div className="intake-drawer-content">
          {detail.isLoading ? (
            <p role="status">Đang tải...</p>
          ) : detail.error ? (
            <p role="alert" className="intake-error">
              {gmailError(detail.error)}
            </p>
          ) : (
            item && (
              <>
                <span className="intake-badge">
                  {labels[item.intake_status]}
                </span>
                <h3>Thông tin email</h3>
                <dl>
                  <dt>Người gửi</dt>
                  <dd>{item.sender || '—'}</dd>
                  <dt>Tiêu đề</dt>
                  <dd>{item.subject || '(Không có tiêu đề)'}</dd>
                  <dt>Địa chỉ nhận</dt>
                  <dd>{item.recipients.join(', ') || 'Chưa lưu thông tin'}</dd>
                  <dt>Ngày nhận vào ATS</dt>
                  <dd>{date(item.imported_at)}</dd>
                  <dt>Phân loại</dt>
                  <dd>
                    {reasonLabels[item.routing_reason] || item.routing_reason}
                  </dd>
                </dl>
                <div className="intake-file-tools">
                  <button
                    className="ws-button secondary"
                    disabled={fileLoading}
                    onClick={() => void loadFile()}
                  >
                    {fileLoading
                      ? 'Đang tải file...'
                      : fileUrl
                        ? 'Tải lại file CV'
                        : 'Mở file CV'}
                  </button>
                  {fileUrl && (
                    <a
                      href={fileUrl}
                      download={item.filename}
                      className="ws-text-link"
                    >
                      Tải xuống CV ↓
                    </a>
                  )}
                </div>
                {fileError && (
                  <p role="alert" className="intake-error">
                    {fileError}
                  </p>
                )}
                {fileUrl && item.filename.toLowerCase().endsWith('.pdf') && (
                  <iframe
                    title="Xem trước CV PDF"
                    src={fileUrl}
                    className="intake-pdf"
                  />
                )}
                <h3>Phiên tuyển dụng</h3>
                <p>
                  {item.position || 'Chưa xác định'}{' '}
                  {item.intake_code
                    ? `· [${item.intake_code.toUpperCase()}]`
                    : ''}
                </p>
                {!final && (
                  <>
                    <label className="intake-field">
                      Gán / chuyển phiên tuyển dụng
                      <select
                        value={chosen}
                        disabled={mutation.isPending}
                        onChange={(e) => setChosen(e.target.value)}
                      >
                        <option value="">Chọn phiên đang mở...</option>
                        {sessions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.position} · {s.intake_code || 'Chưa có mã'}
                          </option>
                        ))}
                      </select>
                    </label>
                    {sessionsError && (
                      <p role="alert" className="intake-error">
                        {sessionsError}
                      </p>
                    )}
                    <button
                      className="ws-button secondary"
                      disabled={!chosen || mutation.isPending}
                      onClick={() => submit('assign')}
                    >
                      Lưu phiên tuyển dụng
                    </button>
                    <label className="intake-field">
                      Ghi chú / lý do không hợp lệ
                      <textarea
                        maxLength={2000}
                        rows={3}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        disabled={mutation.isPending}
                        placeholder="Bắt buộc nhập lý do nếu đánh dấu CV không hợp lệ"
                      />
                    </label>
                    <div className="intake-decision-actions">
                      <button
                        className="ws-button"
                        disabled={
                          !item.recruitment_session_id || mutation.isPending
                        }
                        onClick={() => submit('accept')}
                      >
                        Tiếp nhận CV
                      </button>
                      <button
                        className="ws-button intake-reject"
                        disabled={!reason.trim() || mutation.isPending}
                        onClick={() => submit('reject')}
                      >
                        Đánh dấu không hợp lệ
                      </button>
                    </div>
                    <p className="ws-demo-note">
                      Cần lưu phiên trước khi tiếp nhận. Quyết định được lưu
                      cùng người xử lý và thời điểm.
                    </p>
                  </>
                )}
                {item.intake_status === 'ACCEPTED' && (
                  <div className="intake-info">
                    CV đã được tiếp nhận. Bước trích xuất AI và tạo hồ sơ ứng
                    tuyển chưa được nối trong phiên bản này.
                  </div>
                )}
                {mutation.error && (
                  <p className="intake-error" role="alert">
                    {gmailError(mutation.error)}
                  </p>
                )}
                {saved && (
                  <p role="status" className="intake-success">
                    {saved}
                  </p>
                )}
                <h3>Lịch sử xử lý</h3>
                {!item.history?.length ? (
                  <p className="intake-muted">Chưa có thao tác xử lý.</p>
                ) : (
                  item.history.map((event, index) => (
                    <div className="intake-history" key={index}>
                      <strong>
                        {event.action === 'assign'
                          ? 'Gán phiên tuyển dụng'
                          : event.action === 'accept'
                            ? 'Tiếp nhận CV'
                            : 'Đánh dấu không hợp lệ'}
                      </strong>
                      <small>
                        {date(event.created_at)} · Người xử lý:{' '}
                        {event.actor_name || 'HR Manager'}
                      </small>
                      {event.reason && <p>{event.reason}</p>}
                    </div>
                  ))
                )}
              </>
            )
          )}
        </div>
      </section>
    </div>
  )
}
