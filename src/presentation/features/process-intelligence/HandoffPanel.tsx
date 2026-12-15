import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import HttpClient from '@/infrastructure/http/HttpClient'
import { getFormattedErrorMessage } from '@/application/dto/response/ErrorResponse'
import { Bars } from './OperationsCharts'

type Profile = {
  sessions: number
  missing: number
  near: number
  overdue: number
  unknown: number
  unmatched: number
  queues: Record<string, number>
}
type Choice = {
  id: string
  name: string
  before: Profile
  after: Profile
  suggested: boolean
  version: string
}
type Plan = {
  pending_mail: Record<string, number>
  session: {
    hr_name: string | null
    title: string
    unknown: number
    unmatched: number
    queues: Record<string, number>
  }
  source: Profile | null
  after_source: Profile | null
  choices: Choice[]
}
const pending = (p: Profile) =>
  Object.values(p.queues).reduce((a, b) => a + b, 0)
const labels: Record<string, string> = {
  intake: 'tiếp nhận',
  screen: 'sàng lọc',
  schedule: 'xếp lịch',
  interview: 'kết quả phỏng vấn',
  offer: 'chuẩn bị offer',
  reply: 'phản hồi offer',
}
function Delta({
  name,
  before,
  after,
}: {
  name: string
  before: Profile
  after: Profile
}) {
  return (
    <tr>
      <th scope="row">{name}</th>
      <td>
        {before.sessions} → {after.sessions}
      </td>
      <td>
        {pending(before)} → {pending(after)}
      </td>
      <td>
        {before.near + before.overdue} → {after.near + after.overdue}
      </td>
      <td>
        {before.missing} → {after.missing}
      </td>
    </tr>
  )
}
export default function HandoffPanel({
  sessionId,
  onApplied,
  onKeep,
}: {
  sessionId: string
  onApplied: () => void
  onKeep: () => void
}) {
  const url = 'api/v1/process-intelligence/operations/' + sessionId + '/handoff'
  const [selected, setSelected] = useState('')
  const [ack, setAck] = useState('')
  const plan = useQuery({
    queryKey: ['session-handoff', sessionId],
    retry: false,
    queryFn: async ({ signal }) =>
      (await HttpClient.getAxiosInstance().get<{ data: Plan }>(url, { signal }))
        .data.data,
  })
  const data = plan.data
  const choice =
    data?.choices.find((c) => c.id === selected) ?? data?.choices[0]
  const confirm = useMutation({
    mutationFn: async (c: Choice) =>
      HttpClient.getAxiosInstance().post(url, {
        hr_id: c.id,
        version: c.version,
        reviewed: true,
      }),
    onSuccess: onApplied,
    onError: () => {
      setAck('')
      void plan.refetch()
    },
  })
  if (plan.isError)
    return (
      <p role="alert">
        Không thể kiểm tra phương án hiện tại.{' '}
        <button onClick={() => plan.refetch()}>Thử lại</button>
      </p>
    )
  if (!data) return <p role="status">Đang kiểm tra công việc cần bàn giao…</p>
  return (
    <section className="ro-handoff">
      <h3>Bàn giao nguyên phiên · {data.session.title}</h3>
      <p>HR nhận sẽ phụ trách toàn bộ hồ sơ và các bước tiếp theo của phiên.</p>
      {!choice ? (
        <p>Chưa có HR khác hợp lệ để nhận phiên.</p>
      ) : (
        <>
          <label>
            HR nhận phiên{' '}
            <select
              disabled={confirm.isPending}
              value={choice.id}
              onChange={(e) => {
                setSelected(e.target.value)
                setAck('')
              }}
            >
              {data.choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            {choice.suggested
              ? data.source
                ? 'Phương án thu hẹp chênh lệch số phiên và không làm tăng chênh lệch số CV chờ.'
                : 'Phiên cần HR hợp lệ phụ trách.'
              : 'Có thể giữ nguyên phân công. Dữ liệu hiện tại chưa ủng hộ việc chuyển chỉ để cân bằng khối lượng.'}
          </p>
          <div className="ro-scroll">
            <table>
              <caption>Trước → sau khi bàn giao</caption>
              <thead>
                <tr>
                  {[
                    'HR',
                    'Phiên mở',
                    'CV chờ đã biết',
                    'Phiên sát/quá hạn',
                    'Chỉ tiêu thiếu',
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.source && data.after_source && (
                  <Delta
                    name={data.session.hr_name ?? 'HR hiện tại'}
                    before={data.source}
                    after={data.after_source}
                  />
                )}
                <Delta
                  name={choice.name}
                  before={choice.before}
                  after={choice.after}
                />
              </tbody>
            </table>
          </div>
          <div className="ro-card ro-handoff-impact">
            <h3>Tác động phân bổ CV</h3>
            <small>Trước và sau bàn giao · cùng thang đo</small>
            <Bars
              rows={[
                ...(data.source && data.after_source
                  ? ([
                      [
                        (data.session.hr_name ?? 'HR hiện tại') + ' · trước',
                        pending(data.source),
                        '#9daac1',
                      ],
                      [
                        (data.session.hr_name ?? 'HR hiện tại') + ' · sau',
                        pending(data.after_source),
                        '#0D9488',
                      ],
                    ] as [string, number, string][])
                  : []),
                [choice.name + ' · trước', pending(choice.before), '#9daac1'],
                [choice.name + ' · sau', pending(choice.after), '#14B8A6'],
              ]}
            />
          </div>
          <h4>Công việc cần tiếp nối</h4>
          <p>
            {Object.entries(data.session.queues)
              .filter(([, n]) => n > 0)
              .map(([k, n]) => n + ' ' + labels[k])
              .join(' · ') || 'Chưa ghi nhận hồ sơ đang chờ.'}
          </p>
          {Object.keys(data.pending_mail).length > 0 && (
            <p>
              Thư cần theo dõi ·{' '}
              {Object.entries(data.pending_mail)
                .map(
                  ([status, n]) =>
                    n +
                    ' ' +
                    ({
                      DRAFT: 'thư nháp',
                      QUEUED: 'chờ gửi',
                      SENDING: 'đang gửi',
                      FAILED: 'gửi lỗi',
                      UNKNOWN: 'chưa rõ kết quả',
                    }[status] ?? status),
                )
                .join(' · ')}
            </p>
          )}
          {(data.session.unknown > 0 || data.session.unmatched > 0) && (
            <p className="ro-caution">
              {data.session.unknown} hồ sơ chưa rõ bước,{' '}
              {data.session.unmatched} mã hồ sơ chưa khớp. Cần đối chiếu thủ
              công.
            </p>
          )}
          <label>
            <input
              type="checkbox"
              checked={ack === choice.version}
              disabled={confirm.isPending}
              onChange={(e) => setAck(e.target.checked ? choice.version : '')}
            />{' '}
            Tôi đã rà soát hồ sơ, lịch hẹn, offer và xác nhận HR có thể tiếp
            nhận.
          </label>
          <div className="ro-actions">
            <button
              disabled={
                ack !== choice.version || confirm.isPending || plan.isFetching
              }
              onClick={() => confirm.mutate(choice)}
              className="ro-primary"
            >
              {confirm.isPending ? 'Đang ghi nhận…' : 'Xác nhận phân công'}
            </button>
          </div>
          {confirm.isError && (
            <p role="alert">
              {getFormattedErrorMessage(
                confirm.error,
                'Không thể phân công. Kiểm tra lại phương án trước khi xác nhận.',
              )}
            </p>
          )}
        </>
      )}
      <button className="ro-link" disabled={confirm.isPending} onClick={onKeep}>
        Giữ nguyên phân công
      </button>
    </section>
  )
}
