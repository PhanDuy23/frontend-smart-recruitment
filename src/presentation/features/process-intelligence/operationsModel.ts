export const stages = {
  screen: 'Sàng lọc',
  schedule: 'Xếp lịch',
  interview: 'Kết quả phỏng vấn',
  offer: 'Chuẩn bị offer',
  reply: 'Phản hồi offer',
} as const

export type StageKey = keyof typeof stages
export type Queues = Record<StageKey, number> & { intake?: number }
export type Coverage = { queues: Queues; unknown: number; unmatched: number }

export const reasons = {
  overdue: 'Quá hạn tuyển',
  urgent: 'Còn tối đa 2 ngày',
  near: 'Còn tối đa 5 ngày',
} as const

export type Alert = Coverage & {
  id: string
  title: string
  intake_code: string | null
  headcount: number
  accepted: number
  missing: number
  deadline: keyof typeof reasons | null
  needs_hr: boolean
  hr_name: string | null
  sla_due_at: string | null
  application_deadline: string | null
}

export type Staff = Coverage & {
  id: string
  fullname: string
  sessions: number
  missing: number
  near: number
  overdue: number
}

export type Snapshot = {
  new_session_candidates?: string[]
  sessions?: Alert[]
  as_of: string
  alerts: Alert[]
  staff: Staff[]
}

export type StageSignal = {
  stage: string
  age: { n: number; median: number; p90: number }
  completed: { n: number; p90: number } | null
  bottleneck: boolean | null
  old_cases: number
}

export const stepNames: Record<string, string> = {
  review: 'Tiếp nhận',
  screen: 'Sàng lọc',
  schedule: 'Xếp lịch',
}

export type SignalSession = {
  id: string
  jd: string
  title: string
  stage_signals: StageSignal[]
  comparison: {
    anomaly: boolean | null
    z: number | null
    difference_hours: number | null
    peers: string[]
  }
  get_coverage: { total: number; live_ordered: number }
}

export function signalLabel(stage: StageSignal): string {
  if (stage.bottleneck) {
    return stage.age.median >= 48
      ? 'Điểm nghẽn · chờ kéo dài'
      : 'Điểm nghẽn · vượt mốc lịch sử'
  }
  if (stage.old_cases === 0) return 'Hàng chờ dưới 48 giờ'
  return 'Có hồ sơ chờ từ 48 giờ'
}

export function formatOperationsDate(value: string | null): string {
  return value
    ? new Date(value).toLocaleString('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : 'Chưa đặt hạn'
}

export function totalQueue(q: Queues): number {
  return (Object.keys(stages) as StageKey[]).reduce(
    (sum, key) => sum + (q[key] ?? 0),
    0,
  )
}

export function deriveOperationsMetrics(
  snapshot: Snapshot | undefined,
  signalSessions: SignalSession[] | undefined,
) {
  const mined = new Map((signalSessions ?? []).map((r) => [r.id, r]))
  const sessions = snapshot?.sessions ?? snapshot?.alerts ?? []
  const alerts = sessions.filter((s) => {
    const r = mined.get(s.id)
    return (
      s.deadline ||
      s.needs_hr ||
      r?.stage_signals.some((stage) => stage.bottleneck) ||
      (r?.comparison.anomaly && (r.comparison.z ?? 0) > 0)
    )
  })

  const alertIds = new Set(alerts.map((s) => s.id))
  const bottlenecks = sessions.filter((s) =>
    mined.get(s.id)?.stage_signals.some((r) => r.bottleneck),
  )
  const bottleneckIds = new Set(bottlenecks.map((s) => s.id))
  const otherAlerts = alerts.filter((s) => !bottleneckIds.has(s.id)).length
  const missingHistory = sessions.filter(
    (s) => !alertIds.has(s.id) && !mined.get(s.id)?.get_coverage.live_ordered,
  ).length

  const stageKeys = Object.keys(stages) as StageKey[]
  const stageLabels = Object.values(stages)
  const queueTotals = stageKeys.map((key) =>
    sessions.reduce((sum, s) => sum + s.queues[key], 0),
  )

  const rankedStaff = [...(snapshot?.staff ?? [])].sort(
    (a, b) =>
      Number(Boolean(a.unknown || a.unmatched)) -
        Number(Boolean(b.unknown || b.unmatched)) ||
      a.near + a.overdue - b.near - b.overdue ||
      totalQueue(a.queues) - totalQueue(b.queues) ||
      a.sessions - b.sessions,
  )
  const suggested = rankedStaff.filter((h) =>
    snapshot?.new_session_candidates?.includes(h.id),
  )

  return {
    mined,
    sessions,
    alerts,
    bottlenecks,
    otherAlerts,
    missingHistory,
    stageKeys,
    stageLabels,
    queueTotals,
    rankedStaff,
    suggested,
    firstSuggested: suggested[0],
  }
}
