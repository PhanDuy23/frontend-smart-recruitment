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
          <p>HR xử lý CV tại phiên tuyển dụng được phân công.</p>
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
  const [view, setView] = useState<'needs_attention' | 'routed' | 'discarded'>(
    'needs_attention',
  )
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
    refetchInterval: awaitingOAuth ? 3000 : 30000,
    retry: false,
  })
  const queue = useQuery({
    queryKey: ['gmail-intake', { page, search, status, view }],
    queryFn: ({ signal }) =>
      intakeApi.list(
        { page, page_size: 20, search, view, ...(status ? { status } : {}) },
        signal,
      ),
    retry: false,
    refetchInterval:
      connection.data?.auto_sync?.enabled && connection.data.connected
        ? 15000
        : false,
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
          <h1>CV tiếp nhận</h1>
          <p>Điều phối CV chưa xác định được phiên hoặc HR phụ trách.</p>
        </div>
        <button
          className="ws-button secondary"
          onClick={refresh}
          disabled={queue.isFetching || connection.isFetching}
        >
          Làm mới
        </button>
      </div>
      <section className="ws-panel intake-connection">
        <div className="intake-connection-info">
          <h2>
            Hộp thư tuyển dụng{' '}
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
            {connection.data?.mailbox || 'Chưa có địa chỉ hộp thư tuyển dụng'}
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
      {connected && connection.data?.auto_sync?.enabled && (
        <section className="intake-info" aria-label="Đồng bộ Gmail tự động">
          <strong>
            Tự nhận CV mỗi {connection.data.auto_sync.interval_seconds} giây
          </strong>
          <p>
            {connection.data.auto_sync.phase === 'initial_sync'
              ? 'Đang đồng bộ bù các thư trong Inbox theo từng đợt.'
              : 'Chỉ đọc các thay đổi mới của Gmail. Không cần mở trang này để nhận CV.'}
          </p>
          {connection.data.auto_sync.last_success_at && (
            <p>
              Lần đồng bộ thành công:{' '}
              {new Date(
                connection.data.auto_sync.last_success_at,
              ).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
            </p>
          )}
          {connection.data.auto_sync.last_error && (
            <p role="status" className="intake-error">
              Tạm hoãn đồng bộ: {connection.data.auto_sync.last_error}
              {connection.data.auto_sync.next_poll_at &&
                ` Thử lại sau ${new Date(connection.data.auto_sync.next_poll_at).toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}.`}
            </p>
          )}
        </section>
      )}
      {notice && (
        <div className="intake-info" role="status">
          {notice}
        </div>
      )}
      <details
        className="intake-manual-tools"
        open={connection.data?.auto_sync?.enabled ? undefined : true}
      >
        <summary>Nhận CV thủ công khi cần</summary>
        <section className="ws-panel intake-sync">
          <div>
            <h2>Nhận CV từ Gmail</h2>
            <p>
              Nhận file PDF, DOCX. Tự bỏ qua file đã nhập; chưa trích xuất nội
              dung.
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
              onClick={() =>
                sync.mutate(sync.data?.next_page_token || undefined)
              }
            >
              Đợt tiếp theo →
            </button>
          )}
        </section>
      </details>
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
        <div className="intake-tabs" aria-label="Nhóm CV tiếp nhận">
          {(
            [
              ['needs_attention', 'Cần điều phối'],
              ['routed', 'Đã chuyển vào phiên'],
              ['discarded', 'Đã loại'],
            ] as const
          ).map(([key, title]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => {
                setView(key)
                setStatus('')
                setPage(1)
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <p className="intake-scope-note">
          {view === 'needs_attention'
            ? 'Chuyển CV vào đúng phiên để HR phụ trách kiểm tra, hoặc loại file không phải hồ sơ ứng tuyển.'
            : view === 'routed'
              ? 'Lịch sử chuyển giao. HR xử lý nội dung CV trong phiên tuyển dụng.'
              : 'File đã loại được giữ lại cùng lý do và lịch sử xử lý.'}
        </p>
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
            {Object.entries(labels)
              .filter(([key]) =>
                (view === 'needs_attention'
                  ? ['UNCLASSIFIED', 'UNASSIGNED']
                  : view === 'routed'
                    ? ['PENDING_REVIEW', 'ACCEPTED']
                    : ['INVALID']
                ).includes(key),
              )
              .map(([key, text]) => (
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
            <h2>
              {search || status
                ? 'Không có CV phù hợp bộ lọc'
                : 'Không có CV trong nhóm này'}
            </h2>
            <p>
              {search || status
                ? 'Thử thay đổi từ khóa hoặc trạng thái.'
                : 'CV đúng mã phiên và có HR phụ trách được chuyển thẳng vào phiên.'}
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
                          {view === 'needs_attention'
                            ? 'Điều phối'
                            : 'Xem ghi nhận'}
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
        HR Manager điều phối đầu vào. HR kiểm tra CV trong phiên. CV đã tiếp
        nhận được quản lý tại CV Hub.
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
  sessions: {
    id: string
    position: string
    intake_code: string | null
    hr_email?: string
  }[]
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
  const final = !['UNCLASSIFIED', 'UNASSIGNED'].includes(
    item?.intake_status || '',
  )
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
            <p className="intake-detail-caption">Kiểm tra hồ sơ</p>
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
                            {s.hr_email ? ` · ${s.hr_email}` : ''}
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
                      Chuyển cho HR trong phiên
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
                        className="ws-button intake-reject"
                        disabled={!reason.trim() || mutation.isPending}
                        onClick={() => submit('reject')}
                      >
                        Đánh dấu không hợp lệ
                      </button>
                    </div>
                    <p className="ws-demo-note">
                      Phiên phải đang mở và có HR phụ trách. Sau khi chuyển, HR
                      kiểm tra CV tại phiên.
                    </p>
                  </>
                )}
                {(item.intake_status === 'ACCEPTED' ||
                  item.intake_status === 'PENDING_REVIEW') && (
                  <div className="intake-info">
                    CV đã chuyển vào phiên. HR phụ trách xử lý hồ sơ tại Vị trí
                    tuyển dụng.
                    <a
                      className="ws-text-link"
                      href={`/recruitment-sessions?sessionId=${encodeURIComponent(item.recruitment_session_id || '')}`}
                    >
                      Mở phiên tuyển dụng →
                    </a>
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
