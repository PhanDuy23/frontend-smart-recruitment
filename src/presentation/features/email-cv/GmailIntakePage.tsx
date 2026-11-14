import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import {
  gmailApi,
  gmailError,
  intakeApi,
  type IntakeDecision,
  type IntakeSession,
  type IntakeStatus,
  type IntakeView,
} from '@/infrastructure/services/gmailApi'
import {
  DataTablePagination,
  SortableTh,
} from '@/presentation/components/table'
import './intake.css'

const labels: Record<IntakeStatus, string> = {
  UNCLASSIFIED: 'Chưa thuộc phiên',
  UNASSIGNED: 'Chưa phân công HR',
  PENDING_REVIEW: 'Chờ HR kiểm tra',
  ACCEPTED: 'Đã tiếp nhận',
  INVALID: 'Không hợp lệ',
}

const reasonLabels: Record<string, string> = {
  RECIPIENT_ALIAS: 'Nhận diện từ địa chỉ email (+code)',
  SUBJECT_CODE: 'Nhận diện từ mã trong tiêu đề',
  RECIPIENT_SUBJECT_CONFLICT: 'Địa chỉ nhận và tiêu đề có mã khác nhau',
  AMBIGUOUS_RECIPIENT_OR_SUBJECT: 'Email có nhiều mã hoặc mã không hợp lệ',
  MISSING_CODE: 'Không có mã phiên tuyển dụng',
  UNKNOWN_CODE: 'Mã không khớp phiên tuyển dụng nào',
  SESSION_NOT_ACCEPTING: 'Phiên đã đóng, hết hạn hoặc JD chưa duyệt',
  NO_ACTIVE_HR: 'Phiên chưa có HR phụ trách hợp lệ',
  NOT_ROUTED: 'CV nhận trước khi có chức năng phân loại',
  MANUAL_ASSIGNMENT: 'Đã điều phối vào phiên thủ công',
}

const date = (value: string) =>
  new Date(value).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  })

function viewForStatus(status: IntakeStatus | ''): IntakeView {
  if (status === 'PENDING_REVIEW' || status === 'ACCEPTED') return 'routed'
  if (status === 'INVALID') return 'discarded'
  return 'needs_attention'
}

function parseSender(sender: string) {
  if (!sender) return { name: '', email: '—' }
  const match = sender.match(/^(?:"?([^"<]+)"?\s*)?<([^>]+)>$/)
  if (match) {
    return { name: match[1]?.trim() || '', email: match[2]?.trim() || '' }
  }
  return { name: '', email: sender }
}

export default function GmailIntakePage() {
  const { user } = useAuth()
  if (user?.role?.name?.toLowerCase() !== 'hr_manager')
    return (
      <main className="ws-page">
        <h1 className="text-2xl font-bold">Duyệt CV ngoài phiên</h1>
        <div className="ws-panel ws-empty">
          <h2>Chức năng dành cho HR Manager</h2>
          <p>
            Màn điều phối CV chưa thuộc phiên tuyển dụng chỉ dành cho Trưởng
            phòng Nhân sự (HR Manager).
          </p>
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
  const [scanLimit, setScanLimit] = useState(10)
  const [connectingGmail, setConnectingGmail] = useState(false)
  const [oauthError, setOauthError] = useState('')
  const oauthWindow = useRef<Window | null>(null)
  const connection = useQuery({
    queryKey: ['gmail-connection'],
    queryFn: ({ signal }) => gmailApi.connection(signal),
    retry: false,
    refetchInterval: connectingGmail ? 3000 : false,
  })
  const connect = useMutation({
    mutationFn: () => gmailApi.start(),
    retry: false,
    onSuccess: ({ authorization_url }) => {
      if (oauthWindow.current) {
        oauthWindow.current.location.href = authorization_url
        setConnectingGmail(true)
      }
    },
    onError: (error) => {
      oauthWindow.current?.close()
      setOauthError(gmailError(error))
      setConnectingGmail(false)
    },
  })

  useEffect(() => {
    if (connectingGmail && connection.data?.connected) {
      oauthWindow.current?.close()
      setConnectingGmail(false)
      setOauthError('')
    }
  }, [connectingGmail, connection.data?.connected])

  useEffect(() => {
    if (!connectingGmail) return
    const timer = setTimeout(() => {
      setConnectingGmail(false)
      setOauthError(
        'Đã hết thời gian chờ kết nối. Kiểm tra lại trạng thái hoặc bắt đầu kết nối mới.',
      )
    }, 600000)
    return () => clearTimeout(timer)
  }, [connectingGmail])

  useEffect(
    () => () => {
      oauthWindow.current?.close()
    },
    [],
  )

  const startGmailConnection = () => {
    setOauthError('')
    const popup = window.open(
      '',
      'recruitment-gmail-oauth',
      'width=600,height=760',
    )
    if (!popup) {
      setOauthError(
        'Trình duyệt đang chặn popup. Cho phép popup rồi bấm kết nối lại.',
      )
      return
    }
    popup.opener = null
    oauthWindow.current = popup
    connect.mutate()
  }
  const view = viewForStatus(status)

  // Sorting state
  type SortField = 'sender' | 'filename' | 'routing_reason' | 'imported_at'
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')

  const handleSort = (field: string) => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc')
      } else {
        setSortField(null)
        setSortDirection('asc')
      }
    } else {
      setSortField(field as SortField)
      setSortDirection('asc')
    }
  }

  const queue = useQuery({
    queryKey: ['gmail-intake', { view, page, search, status }],
    queryFn: ({ signal }) =>
      intakeApi.list(
        {
          page,
          page_size: 20,
          search,
          view,
          ...(status ? { status } : {}),
        },
        signal,
      ),
    retry: false,
  })

  const sortedItems = useMemo(() => {
    const raw = queue.data?.items || []
    if (!sortField) return raw
    return [...raw].sort((a, b) => {
      let valA: any = a[sortField]
      let valB: any = b[sortField]

      if (valA === undefined || valA === null) valA = ''
      if (valB === undefined || valB === null) valB = ''

      if (typeof valA === 'string' && typeof valB === 'string') {
        const cmp = valA.localeCompare(valB, 'vi', { sensitivity: 'base' })
        return sortDirection === 'asc' ? cmp : -cmp
      }

      if (sortField === 'imported_at') {
        const timeA = new Date(valA).getTime() || 0
        const timeB = new Date(valB).getTime() || 0
        return sortDirection === 'asc' ? timeA - timeB : timeB - timeA
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  }, [queue.data?.items, sortField, sortDirection])

  const sessions = useQuery({
    queryKey: ['gmail-intake-sessions'],
    queryFn: ({ signal }) => intakeApi.sessions(signal),
    retry: false,
  })

  const refresh = () => {
    void cache.invalidateQueries({ queryKey: ['gmail-intake'] })
    void sessions.refetch()
  }

  const scan = useMutation({
    mutationFn: (pageToken: string | undefined) =>
      gmailApi.sync(scanLimit, pageToken),
    retry: false,
    onSuccess: () => {
      refresh()
      void cache.invalidateQueries({ queryKey: ['gmail-connection'] })
    },
    onError: () => {
      void connection.refetch()
    },
  })

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(draftSearch.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [draftSearch])

  return (
    <main className="ws-page intake-page">
      <section
        className="ws-panel intake-mail-scan"
        aria-label="Quét CV từ Gmail"
      >
        <div className="intake-mail-scan-heading">
          <div>
            <h2>Nhận CV từ Gmail</h2>
            <p>
              {connection.isPending
                ? 'Đang kiểm tra kết nối Gmail…'
                : connection.data?.connected
                  ? `Đã kết nối: ${connection.data.mailbox}`
                  : connection.data?.requires_reconnect
                    ? `Cần kết nối lại: ${connection.data.mailbox}`
                    : connection.data?.configured
                      ? `Chưa kết nối: ${connection.data.mailbox}`
                      : connection.error
                        ? 'Chưa kiểm tra được kết nối Gmail.'
                        : 'BE chưa cấu hình Gmail OAuth.'}
            </p>
            <p>
              BE tự quét mỗi 24 giờ. Bấm quét để nhận mail mới ngay; file đã
              nhập sẽ được bỏ qua.
            </p>
          </div>
          <div className="intake-mail-scan-actions">
            {connectingGmail && (
              <button
                type="button"
                className="ws-button secondary"
                onClick={() => {
                  oauthWindow.current?.close()
                  setConnectingGmail(false)
                  void connection.refetch()
                }}
              >
                Dừng chờ kết nối
              </button>
            )}
            {connection.data?.configured && !connection.data.connected && (
              <button
                type="button"
                className="ws-button secondary"
                disabled={connect.isPending || connectingGmail}
                onClick={startGmailConnection}
              >
                {connect.isPending || connectingGmail
                  ? 'Đang chờ cấp quyền Google…'
                  : connection.data.requires_reconnect
                    ? 'Kết nối lại Gmail'
                    : 'Kết nối Gmail'}
              </button>
            )}
            {(connection.error || connectingGmail) && (
              <button
                type="button"
                className="ws-button secondary"
                disabled={connection.isFetching}
                onClick={() => void connection.refetch()}
              >
                Kiểm tra kết nối
              </button>
            )}
            <label>
              Số thư/lần{' '}
              <select
                aria-label="Số thư mỗi lần quét"
                value={scanLimit}
                disabled={scan.isPending}
                onChange={(event) => {
                  setScanLimit(Number(event.target.value))
                  scan.reset()
                }}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </label>
            <button
              type="button"
              className="ws-button primary"
              disabled={scan.isPending || !connection.data?.connected}
              aria-busy={scan.isPending}
              onClick={() => scan.mutate(undefined)}
            >
              {scan.isPending ? 'Đang quét Gmail…' : '↻ Quét mail mới'}
            </button>
          </div>
        </div>
        {!connection.data?.connected && connection.data?.configured && (
          <p>
            Kết nối được lưu ở BE, không cần làm lại mỗi lần mở FE. Khi cửa sổ
            Google mở, chọn đúng hộp thư tuyển dụng và cấp quyền; trang này sẽ
            tự cập nhật khi kết nối thành công.
          </p>
        )}
        {oauthError && (
          <p role="alert" className="intake-scan-error">
            {oauthError}
          </p>
        )}
        {connection.error && (
          <p role="alert" className="intake-scan-error">
            {gmailError(connection.error)}
          </p>
        )}
        {scan.error && (
          <p role="alert" className="intake-scan-error">
            {gmailError(scan.error)}
          </p>
        )}
        {scan.data && (
          <div role="status" className="intake-scan-result">
            <p>
              <strong>{scan.data.messages_scanned} thư đã quét</strong> ·{' '}
              {scan.data.imported} file đã nhận · {scan.data.skipped} bỏ qua ·{' '}
              {scan.data.failed} lỗi
            </p>
            <p>
              CV nhận diện đúng phiên được chuyển vào phiên tuyển dụng, có thể
              không xuất hiện ở bộ lọc “CV ngoài phiên”.
            </p>
            {scan.data.imported > 0 && (
              <button
                type="button"
                className="ws-button secondary"
                onClick={() => {
                  setStatus('PENDING_REVIEW')
                  setPage(1)
                  setSearch('')
                  setDraftSearch('')
                }}
              >
                Xem CV chờ HR kiểm tra
              </button>
            )}
            {scan.data.next_page_token && (
              <button
                type="button"
                className="ws-button secondary"
                disabled={scan.isPending}
                onClick={() =>
                  scan.mutate(scan.data?.next_page_token || undefined)
                }
              >
                Quét tiếp các thư còn lại
              </button>
            )}
            {scan.data.items.some((item) => item.status !== 'imported') && (
              <details>
                <summary>Xem file bỏ qua/lỗi</summary>
                <ul>
                  {scan.data.items
                    .filter((item) => item.status !== 'imported')
                    .map((item, index) => (
                      <li key={`${item.message_id}-${index}`}>
                        {item.filename || 'Email'} —{' '}
                        {item.status === 'failed' ? 'Lỗi' : 'Bỏ qua'}:{' '}
                        {item.reason || 'Không có chi tiết'}
                      </li>
                    ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </section>
      <section className="ws-panel intake-list">
        <div className="ws-table-toolbar intake-toolbar">
          <label className="ws-search intake-search">
            ⌕
            <input
              aria-label="Tìm CV tiếp nhận"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Tìm tên file CV, người gửi, tiêu đề email..."
            />
            {draftSearch && (
              <button
                type="button"
                className="intake-search-clear"
                aria-label="Xóa từ khóa"
                onClick={() => setDraftSearch('')}
              >
                ✕
              </button>
            )}
          </label>

          <div className="intake-toolbar-right">
            <select
              aria-label="Lọc trạng thái tiếp nhận"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as IntakeStatus | '')
                setPage(1)
              }}
            >
              <option value="">CV ngoài phiên (Cần điều phối)</option>
              {(Object.entries(labels) as [IntakeStatus, string][]).map(
                ([st, text]) => (
                  <option key={st} value={st}>
                    {text}
                  </option>
                ),
              )}
            </select>

            <button
              type="button"
              className="ws-button secondary"
              onClick={refresh}
              disabled={queue.isFetching || scan.isPending}
              title="Chỉ tải lại danh sách CV đã có trong hệ thống, không quét Gmail"
            >
              ↻ Làm mới danh sách
            </button>
          </div>
        </div>
        <p className="intake-shown-count">
          Đã hiển thị <strong>{queue.data?.total ?? 0}</strong> CV
        </p>

        {queue.isLoading ? (
          <div className="ws-empty" role="status">
            Đang tải danh sách CV...
          </div>
        ) : queue.error ? (
          <div className="ws-empty" role="alert">
            <h2>Không tải được danh sách CV</h2>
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
                : view === 'needs_attention'
                  ? 'Không có CV ngoài phiên cần điều phối'
                  : view === 'routed'
                    ? 'Chưa có CV nào được chuyển vào phiên'
                    : 'Chưa có CV nào bị đánh dấu không hợp lệ'}
            </h2>
            <p>
              {search || status
                ? 'Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.'
                : view === 'needs_attention'
                  ? 'Tất cả hồ sơ CV tiếp nhận đều đã được phân vào phiên tuyển dụng tương ứng.'
                  : 'Chọn nhóm khác ở phía trên để tra cứu lịch sử điều phối CV.'}
            </p>
          </div>
        ) : (
          <>
            <div className="ws-table-scroll">
              <table className="ws-table intake-table">
                <thead>
                  <tr>
                    <SortableTh
                      field="sender"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Người gửi
                    </SortableTh>
                    <SortableTh
                      field="filename"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Tiêu đề & File CV
                    </SortableTh>
                    <SortableTh
                      field="routing_reason"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Nguyên nhân / Phân loại
                    </SortableTh>
                    <SortableTh
                      field="imported_at"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Thời gian nhận
                    </SortableTh>
                    <SortableTh align="right">Thao tác</SortableTh>
                  </tr>
                </thead>
                <tbody>
                  {sortedItems.map((item) => {
                    const needsRouting =
                      item.intake_status === 'UNCLASSIFIED' ||
                      item.intake_status === 'UNASSIGNED'
                    const { name, email } = parseSender(item.sender)
                    return (
                      <tr
                        key={item.id}
                        className="intake-row"
                        onClick={() => setSelected(item.id)}
                      >
                        <td>
                          <div
                            className="intake-sender-cell"
                            title={item.sender}
                          >
                            {name ? (
                              <>
                                <strong className="intake-sender-name">
                                  {name}
                                </strong>
                                <small className="intake-sender-email">
                                  {email}
                                </small>
                              </>
                            ) : (
                              <strong className="intake-sender-name">
                                {email}
                              </strong>
                            )}
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="intake-subject-highlight"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelected(item.id)
                            }}
                            title={item.subject || item.filename}
                          >
                            {item.subject || item.filename}
                          </button>
                          <button
                            type="button"
                            className="intake-file-sub"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelected(item.id)
                            }}
                            title={item.filename}
                          >
                            <span className="intake-file-icon">📄</span>
                            <span>{item.filename}</span>
                          </button>
                        </td>
                        <td>
                          <span className="intake-reason-text">
                            {reasonLabels[item.routing_reason] ||
                              item.routing_reason}
                          </span>
                        </td>
                        <td>{date(item.imported_at)}</td>
                        <td>
                          <button
                            type="button"
                            className={`intake-action-btn ${needsRouting ? 'primary' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelected(item.id)
                            }}
                          >
                            {needsRouting ? 'Điều phối ↗' : 'Chi tiết ↗'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <DataTablePagination
              page={page}
              pageSize={20}
              total={queue.data.total}
              onPageChange={setPage}
              label="CV"
            />
          </>
        )}
      </section>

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
  sessions: IntakeSession[]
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
    onSuccess: (item, variables) => {
      cache.setQueryData(['gmail-intake-detail', id], item)
      void cache.invalidateQueries({ queryKey: ['gmail-intake'] })
      setReason('')
      setSaved(
        variables.action === 'assign'
          ? 'Đã gán phiên tuyển dụng và chuyển hồ sơ cho HR phụ trách.'
          : 'Đã đánh dấu CV không hợp lệ.',
      )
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
    } catch (e: any) {
      let msg = 'Không thể tải file CV từ lưu trữ S3.'
      if (e?.response?.data instanceof Blob) {
        try {
          const text = await e.response.data.text()
          const json = JSON.parse(text)
          if (json?.error?.message) {
            msg = json.error.message
          }
        } catch {
          // ignore
        }
      } else {
        msg = gmailError(e)
      }
      setFileError(msg)
    } finally {
      setFileLoading(false)
    }
  }

  const item = detail.data
  const canRouteOrReject =
    item?.intake_status === 'UNCLASSIFIED' ||
    item?.intake_status === 'UNASSIGNED'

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
            <p className="ws-eyebrow">ĐIỀU PHỐI HỒ SƠ NGOÀI PHIÊN</p>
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
            <p role="status">Đang tải thông tin CV...</p>
          ) : detail.error ? (
            <p role="alert" className="intake-error">
              {gmailError(detail.error)}
            </p>
          ) : (
            item && (
              <>
                <h3>Thông tin hồ sơ & email gốc</h3>
                <dl>
                  <dt>Người gửi</dt>
                  <dd>{item.sender || '—'}</dd>
                  <dt>Tiêu đề</dt>
                  <dd>{item.subject || '(Không có tiêu đề)'}</dd>
                  <dt>Địa chỉ nhận</dt>
                  <dd>{item.recipients.join(', ') || 'Chưa lưu thông tin'}</dd>
                  <dt>Ngày nhận</dt>
                  <dd>{date(item.imported_at)}</dd>
                  <dt>Phiên hiện tại</dt>
                  <dd>
                    {item.position
                      ? `${item.position}${item.intake_code ? ` · [#${item.intake_code}]` : ''}`
                      : 'Chưa thuộc phiên tuyển dụng nào'}
                  </dd>
                </dl>

                <div className="intake-file-tools">
                  <button
                    type="button"
                    className="ws-button secondary"
                    disabled={fileLoading}
                    onClick={() => void loadFile()}
                  >
                    {fileLoading
                      ? 'Đang tải file...'
                      : fileUrl
                        ? 'Tải lại file CV'
                        : 'Mở xem file CV'}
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
                    src={`${fileUrl}#toolbar=0&navpanes=0&view=FitH`}
                    className="intake-pdf"
                  />
                )}

                {canRouteOrReject ? (
                  <div className="intake-routing-box">
                    <h3>Điều phối hoặc loại bỏ hồ sơ</h3>
                    <label className="intake-field">
                      Gán / chuyển phiên tuyển dụng
                      <select
                        value={chosen}
                        disabled={mutation.isPending}
                        onChange={(e) => setChosen(e.target.value)}
                      >
                        <option value="">
                          Chọn phiên tuyển dụng đang mở...
                        </option>
                        {sessions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.position} ·{' '}
                            {s.intake_code ? `#${s.intake_code}` : 'Chưa có mã'}
                            {s.hr_email ? ` — HR: ${s.hr_email}` : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    {sessionsError && (
                      <p role="alert" className="intake-error">
                        {sessionsError}
                      </p>
                    )}

                    <label className="intake-field">
                      Ghi chú điều phối / Lý do không hợp lệ
                      <textarea
                        aria-label="Ghi chú / lý do không hợp lệ"
                        maxLength={2000}
                        rows={3}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        disabled={mutation.isPending}
                        placeholder="Nhập ghi chú cho HR phụ trách (tùy chọn khi gán phiên) hoặc bắt buộc nhập lý do nếu đánh dấu CV không hợp lệ..."
                      />
                    </label>

                    <div className="intake-decision-actions">
                      <button
                        type="button"
                        className="ws-button"
                        disabled={!chosen || mutation.isPending}
                        onClick={() => submit('assign')}
                      >
                        {mutation.isPending &&
                        mutation.variables?.action === 'assign'
                          ? 'Đang chuyển phiên...'
                          : 'Chuyển vào phiên tuyển dụng'}
                      </button>
                      <button
                        type="button"
                        className="ws-button intake-reject"
                        disabled={!reason.trim() || mutation.isPending}
                        onClick={() => submit('reject')}
                      >
                        {mutation.isPending &&
                        mutation.variables?.action === 'reject'
                          ? 'Đang xử lý...'
                          : 'Đánh dấu không hợp lệ'}
                      </button>
                    </div>
                    <p className="intake-routing-hint">
                      Sau khi chuyển vào phiên, CV sẽ chuyển sang trạng thái{' '}
                      <strong>Chờ HR kiểm tra</strong> và do HR phụ trách phiên
                      đó trực tiếp duyệt tiếp nhận hoặc từ chối.
                    </p>
                  </div>
                ) : item.intake_status === 'PENDING_REVIEW' ? (
                  <div className="intake-info">
                    Hồ sơ đã được chuyển vào phiên{' '}
                    <strong>{item.position || 'tuyển dụng'}</strong>. HR phụ
                    trách phiên sẽ kiểm tra và quyết định tiếp nhận hoặc từ chối
                    tại màn <em>Vị trí & Phiên tuyển dụng</em>.
                  </div>
                ) : item.intake_status === 'ACCEPTED' ? (
                  <div className="intake-info">
                    CV đã được HR phụ trách phiên tiếp nhận vào quy trình tuyển
                    dụng.
                  </div>
                ) : (
                  <div className="intake-alert">
                    Hồ sơ này đã bị đánh dấu không hợp lệ và loại khỏi hàng chờ.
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
                          : event.action === 'accept' ||
                              event.action === 'approve'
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
