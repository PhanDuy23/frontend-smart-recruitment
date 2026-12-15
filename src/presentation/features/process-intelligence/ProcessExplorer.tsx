import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getFormattedErrorMessage } from '@/application/dto/response/ErrorResponse'
import { processIntelligenceApi } from '@/infrastructure/services/processIntelligenceApi'
import { queryKeys } from '@/shared/queryKeys'
import InvestigationPanel from './InvestigationPanel'
import {
  activities,
  choiceNames,
  PiIcon,
  ScopePicker,
  type Activity,
} from './WorkspaceControls'
import {
  Explorer,
  fmt,
  stageName,
  stamp,
  type Detail,
  type Result,
  type Session,
} from './explorer/ProcessGraphView'
import './process.css'

export default function ProcessExplorer({
  initialSessionId,
}: { initialSessionId?: string } = {}) {
  const [scope, setScope] = useState<string[]>(
    initialSessionId ? [initialSessionId] : [],
  )
  const [tab, setTab] = useState<Activity>('analysis')
  const [visited, setVisited] = useState<Partial<Record<Activity, boolean>>>({})
  const [picker, setPicker] = useState(false)
  const [page, setPage] = useState(0)
  const scopeButton = useRef<HTMLButtonElement>(null)
  const id = scope.length === 1 ? scope[0] : ''
  const key = scope.join(',')
  const go = (next: Activity) => {
    setTab(next)
    setVisited((v) => ({ ...v, [next]: true }))
  }
  const closePicker = () => {
    setPicker(false)
    scopeButton.current?.focus()
  }
  const applyScope = (ids: string[]) => {
    const sorted = [...new Set(ids)].sort()
    if (sorted.join(',') !== key) {
      setPage(0)
      setScope(sorted)
      setVisited({ [tab]: true })
    }
    closePicker()
  }
  const root = useQuery({
    queryKey: queryKeys.processIntelligence.portfolio(),
    queryFn: ({ signal }) =>
      processIntelligenceApi.getProcessView<Result<Session>>(
        'portfolio',
        signal,
      ),
    retry: false,
  })
  const choices = useQuery({
    queryKey: queryKeys.processIntelligence.sessionChoices(),
    queryFn: ({ signal }) =>
      processIntelligenceApi.getProcessView<
        Result<Pick<Session, 'id' | 'title' | 'jd'>>
      >('sessions', signal),
    enabled: root.isError,
    retry: false,
  })
  const options = root.data?.sessions ?? choices.data?.sessions ?? []
  const names = choiceNames(options)
  const namedOptions = options.map((s) => ({
    ...s,
    title: names.get(s.id) ?? s.title,
  }))
  const query = useQuery({
    queryKey: queryKeys.processIntelligence.group(scope),
    queryFn: ({ signal }) =>
      processIntelligenceApi.getProcessView<Result<Session>>(
        'portfolio?' + scope.map((k) => 'session_id=' + k).join('&'),
        signal,
      ),
    enabled: scope.length > 1,
    retry: false,
  })
  const detail = useQuery({
    queryKey: queryKeys.processIntelligence.session(id),
    queryFn: ({ signal }) =>
      processIntelligenceApi.getProcessView<Result<Detail>>(
        'sessions/' + id,
        signal,
      ),
    enabled: !!id,
    retry: false,
  })
  const active = id ? detail : scope.length ? query : root
  const data = active.data
  const session = detail.data?.sessions[0]
  const first = data?.sessions[0]
  const journalUnavailable =
    (active.error as { error?: { status?: number } } | null)?.error?.status ===
      503 &&
    getFormattedErrorMessage(active.error, '').includes('chưa được kích hoạt')
  const canPick = options.length > 0
  const refresh = () => {
    void active.refetch()
    if (scope.length) void root.refetch()
    if (root.isError) void choices.refetch()
  }
  const openPicker = () => {
    setPicker(true)
    scopeButton.current?.scrollIntoView({ block: 'nearest' })
  }
  const openSession = (sessionId: string) => {
    applyScope([sessionId])
    go('analysis')
  }
  useEffect(() => {
    const previous = document.title
    document.title = 'Phân tích quy trình | SmartRecruitment'
    return () => {
      document.title = previous
    }
  }, [])
  const scopeTitle = id
    ? names.get(id)
    : scope.length
      ? scope.length + ' phiên đã chọn'
      : 'Tất cả phiên tuyển dụng'
  const pageSize = 8
  const lastPage = Math.max(
    0,
    Math.ceil((data?.sessions.length ?? 0) / pageSize) - 1,
  )
  const visiblePage = Math.min(page, lastPage)
  const observedWait =
    first && (first.get_coverage.live_ordered > 0 || first.total === 0)
  const needScope = (max: number) => (
    <div className="pi-state">
      <h2>
        {scope.length ? 'Thu hẹp phạm vi phiên' : 'Chọn phiên muốn làm việc'}
      </h2>
      <p>Chọn từ 1 đến {max} phiên để điều tra cùng AI.</p>
      {canPick && (
        <button className="pi-primary" onClick={openPicker}>
          Chọn phiên
        </button>
      )}
    </div>
  )
  return (
    <main className="pi-page">
      <header className="pi-heading">
        <div>
          <h1>Phân tích quy trình tuyển dụng</h1>
          <p>
            Xem hồ sơ đang chờ ở đâu và điều tra dựa trên nhật ký tuyển dụng.
          </p>
        </div>
        <button onClick={refresh} disabled={active.isFetching}>
          <PiIcon name="refresh" />
          {active.isFetching ? 'Đang cập nhật…' : 'Làm mới dữ liệu'}
        </button>
      </header>
      <section className="pi-scope">
        <div className="pi-scope-row">
          <span className="pi-symbol">
            <PiIcon name="scope" />
          </span>
          <div className="pi-scope-name">
            <small>Phạm vi làm việc</small>
            <strong>{scopeTitle ?? 'Phiên đã chọn'}</strong>
          </div>
          <button
            ref={scopeButton}
            aria-expanded={picker}
            aria-controls="pi-picker"
            onClick={() => (picker ? closePicker() : openPicker())}
            disabled={!canPick}
          >
            Chọn phiên ▾
          </button>
          {data && (
            <small className="pi-asof">Dữ liệu lúc {stamp(data.as_of)}</small>
          )}
        </div>
        {choices.isError && (
          <p role="alert">
            Không tải được danh sách phiên.{' '}
            <button onClick={() => choices.refetch()}>Thử lại</button>
          </p>
        )}
        {picker && (
          <ScopePicker
            options={options}
            names={names}
            scope={scope}
            onApply={applyScope}
            onClose={closePicker}
          />
        )}
      </section>
      <nav
        className="pi-nav"
        role="tablist"
        aria-label="Công việc phân tích"
        onKeyDown={(e) => {
          const keys = Object.keys(activities) as Activity[]
          const index = keys.indexOf(tab)
          const to =
            e.key === 'ArrowRight'
              ? keys[(index + 1) % keys.length]
              : e.key === 'ArrowLeft'
                ? keys[(index + keys.length - 1) % keys.length]
                : e.key === 'Home'
                  ? keys[0]
                  : e.key === 'End'
                    ? keys[keys.length - 1]
                    : null
          if (to) {
            e.preventDefault()
            go(to)
            document.getElementById('pi-tab-' + to)?.focus()
          }
        }}
      >
        {(Object.entries(activities) as [Activity, string][]).map(
          ([k, name]) => (
            <button
              role="tab"
              key={k}
              id={'pi-tab-' + k}
              aria-selected={tab === k}
              aria-controls={'pi-view-' + k}
              tabIndex={tab === k ? 0 : -1}
              onClick={() => go(k)}
            >
              <PiIcon name={k} />
              {name}
            </button>
          ),
        )}
      </nav>
      <div
        className="pi-view"
        role="tabpanel"
        id="pi-view-analysis"
        aria-labelledby="pi-tab-analysis"
        hidden={tab !== 'analysis'}
      >
        {active.isPending ? (
          <div className="pi-state" role="status">
            Đang tổng hợp hành trình hồ sơ…
          </div>
        ) : active.isError ? (
          <div className="pi-state" role="alert">
            <span className="pi-symbol">
              <PiIcon name="analysis" />
            </span>
            <h2>
              {journalUnavailable
                ? 'Chưa bật theo dõi hành trình hồ sơ'
                : 'Không tải được phân tích'}
            </h2>
            <p>
              {journalUnavailable
                ? 'Khi nhật ký được kích hoạt, bạn sẽ thấy hồ sơ đang chờ ở bước nào.'
                : getFormattedErrorMessage(active.error)}
            </p>
            <button onClick={refresh}>Tải lại phân tích</button>
          </div>
        ) : data && first ? (
          <>
            <section className="pi-focus">
              <div>
                <span className="pi-focus-label">
                  <PiIcon name="analysis" />
                  {id
                    ? 'Hàng chờ của phiên'
                    : first.pressure_hours > 0
                      ? 'Phiên nên xem trước'
                      : 'Hành trình phiên'}
                </span>
                <h2>
                  {id
                    ? observedWait
                      ? first.waiting + ' hồ sơ đang chờ xử lý'
                      : 'Chưa đủ mốc để đo hàng chờ'
                    : (names.get(first.id) ?? first.title)}
                </h2>
                <p>
                  {!id &&
                    (observedWait
                      ? first.waiting + ' hồ sơ đang chờ theo nhật ký. '
                      : 'Chưa đủ lịch sử để đo hàng chờ. ')}
                  {first.bottlenecks.length
                    ? 'Cần xem bước ' +
                      first.bottlenecks
                        .map((b) => stageName(b.stage).toLowerCase())
                        .join(', ') +
                      '.'
                    : !id && first.pressure_hours > 0
                      ? 'Phiên có tổng thời gian chờ cao nhất trong phạm vi đã chọn.'
                      : first.get_coverage.ordered +
                        ' trên ' +
                        first.total +
                        ' hồ sơ có đủ mốc để xác định thứ tự.'}
                </p>
              </div>
              <button
                onClick={() => (id ? go('investigate') : openSession(first.id))}
              >
                {id ? 'Điều tra bằng AI' : 'Xem hành trình phiên'}{' '}
                <PiIcon name="arrow" />
              </button>
            </section>
            {id && session ? (
              <Explorer key={id} s={session} />
            ) : (
              <section className="pi-box">
                <h2>Các phiên cần theo dõi</h2>
                {Object.keys(data.common_bottlenecks).length > 0 && (
                  <div className="pi-common">
                    <span>Lọc theo điểm nghẽn</span>
                    {Object.entries(data.common_bottlenecks).map(
                      ([stage, ids]) => (
                        <button key={stage} onClick={() => applyScope(ids)}>
                          {stageName(stage)} · {ids.length} phiên
                        </button>
                      ),
                    )}
                  </div>
                )}
                <p>
                  Xếp theo tổng giờ chờ của những hồ sơ có đủ mốc để xác định
                  bước đang chờ.
                </p>
                <div className="pi-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Phiên tuyển dụng</th>
                        <th>Hồ sơ chờ</th>
                        <th>Tổng giờ chờ</th>
                        <th>Bước cần điều tra</th>
                        <th>Hồ sơ đủ mốc</th>
                        <th>So với cùng JD</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.sessions
                        .slice(
                          visiblePage * pageSize,
                          (visiblePage + 1) * pageSize,
                        )
                        .map((s) => (
                          <tr key={s.id}>
                            <td>
                              <button
                                className="pi-link"
                                onClick={() => applyScope([s.id])}
                              >
                                {s.title} ↗
                              </button>
                              <small>
                                {names.get(s.id)?.replace(s.title + ' · ', '')}{' '}
                                ·{' '}
                                {s.status === 'OPEN'
                                  ? 'Đang mở'
                                  : s.status === 'CLOSED'
                                    ? 'Đã đóng'
                                    : s.status}
                              </small>
                            </td>
                            <td>
                              {s.status === 'OPEN' &&
                              s.total !== 0 &&
                              !s.get_coverage.live_ordered
                                ? 'Thiếu lịch sử'
                                : s.waiting}
                            </td>
                            <td>
                              {s.get_coverage.live_ordered
                                ? fmt(s.pressure_hours)
                                : '—'}
                            </td>
                            <td>
                              {s.bottlenecks
                                .map((b) => stageName(b.stage))
                                .join(', ') || '—'}
                            </td>
                            <td>
                              {s.get_coverage.ordered}/{s.get_coverage.total}
                            </td>
                            <td>
                              {s.comparison.anomaly === null
                                ? 'Chưa đủ căn cứ'
                                : s.comparison.anomaly
                                  ? 'Có độ lệch'
                                  : 'Trong ngưỡng'}
                              {s.baseline && (
                                <small>
                                  Trung vị {fmt(s.baseline.median)} giờ ·{' '}
                                  {s.baseline.n} lượt ·{' '}
                                  {s.comparison.peers.length} phiên đối chiếu
                                </small>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {lastPage > 0 && (
                  <div className="pi-paging">
                    <span>
                      Phiên {visiblePage * pageSize + 1}–
                      {Math.min(
                        data.sessions.length,
                        (visiblePage + 1) * pageSize,
                      )}{' '}
                      trong {data.sessions.length}
                    </span>
                    <button
                      disabled={!visiblePage}
                      onClick={() => setPage(visiblePage - 1)}
                    >
                      Trước
                    </button>
                    <button
                      disabled={visiblePage === lastPage}
                      onClick={() => setPage(visiblePage + 1)}
                    >
                      Tiếp
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        ) : (
          <div className="pi-state">
            <h2>Chưa có phiên tuyển dụng</h2>
            <p>
              Các phiên sẽ xuất hiện ở đây sau khi được mở trong mục Quản lý
              phiên tuyển dụng.
            </p>
          </div>
        )}
      </div>
      <div
        className="pi-view"
        role="tabpanel"
        id="pi-view-investigate"
        aria-labelledby="pi-tab-investigate"
        hidden={tab !== 'investigate'}
      >
        {visited.investigate &&
          (journalUnavailable ? (
            <div className="pi-state">
              <h2>Điều tra cần nhật ký tuyển dụng</h2>
              <p>
                Hãy đề nghị quản trị viên kích hoạt nhật ký để AI có căn cứ kiểm
                tra.
              </p>
            </div>
          ) : !scope.length || scope.length > 12 ? (
            needScope(12)
          ) : (
            <InvestigationPanel
              key={key}
              ids={scope}
              initialStage={session?.bottlenecks[0]?.stage}
              focus={id || undefined}
              peers={
                id
                  ? namedOptions.filter(
                      (o) =>
                        o.id !== id &&
                        o.jd === options.find((s) => s.id === id)?.jd,
                    )
                  : []
              }
              openSession={openSession}
            />
          ))}
      </div>
    </main>
  )
}
