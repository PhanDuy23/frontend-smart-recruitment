import { z } from 'zod'

const count = z.number().int().nonnegative()
const score = z.number().finite().nullable()
const queues = z.object({
  intake: count,
  screen: count,
  schedule: count,
  interview: count,
  offer: count,
  reply: count,
})
const quality = { queues, unknown: count, unmatched: count }
const workload = z.object({
  ...quality,
  sessions: count,
  near: count,
  overdue: count,
  missing: count,
  score,
})
export const deadlineSchema = z.enum(['overdue', 'urgent', 'near']).nullable()
const session = z.object({
  ...quality,
  id: z.string(),
  jd_id: z.string(),
  title: z.string(),
  intake_code: z.string().nullable(),
  updated_at: z.string(),
  assigned_hr_id: z.string().nullable(),
  hr_name: z.string().nullable(),
  deadline: deadlineSchema,
  sla_due_at: z.string().nullable(),
  application_deadline: z.string().nullable(),
  headcount: count.positive(),
  accepted: count,
  missing: count,
  needs_hr: z.boolean(),
})
const snapshotSession = session.extend({ allocation_recommended: z.boolean() })
const mail = z.record(count)
const review = z.object({
  interviews: count,
  offers: count,
  pending_mail: mail,
})
const choice = z.object({
  id: z.string(),
  name: z.string(),
  before: workload,
  after: workload,
  source_after_score: score,
  suggested: z.boolean(),
  confirmable: z.boolean(),
  blockers: z.array(z.string()),
  improvement: score,
  spread_after: score,
  review,
})
const criteria = z.object({
  sessions: count,
  waiting_cvs: count,
  sla_pressure: count,
  missing: count,
})
const signed = z.object({
  sessions: z.number().finite(),
  waiting_cvs: z.number().finite(),
  sla_pressure: z.number().finite(),
  missing: z.number().finite(),
})
const explanation = z.object({
  score_gap: z.number().finite(),
  raw_gaps: signed,
  met: z.array(criteria.keyof()),
  pressure_limit: count,
  source_reduction: z.number().finite(),
  contributions: signed,
  source_after: criteria,
  group_before: criteria,
  group_after: criteria,
  improvement_percent: score,
  ties: z.array(
    z.object({
      rank: count.positive(),
      criterion: z.enum([
        'overdue',
        'sla_pressure',
        'interviews',
        'offers',
        'mail',
        'waiting_cvs',
        'sessions',
        'session_id',
        'target_hr_id',
      ]),
    }),
  ),
})
const contextId = z.string().regex(/^[a-f0-9]{64}$/)
const range = z.tuple([count, count])
const bounds = z.object({
  sessions: range,
  waiting_cvs: range,
  sla_pressure: range,
  missing: range,
})
export const snapshotSchema = z.object({
  context_id: contextId,
  as_of: z.string(),
  sessions: z.array(snapshotSession),
  alerts: z.array(snapshotSession),
  staff: z.array(workload.extend({ id: z.string(), fullname: z.string() })),
  new_session_candidates: z.array(z.string()),
  allocation: z.object({
    status: z.enum(['insufficient_data', 'review_transfer', 'keep_assignment']),
    weights: criteria,
    spread_before: score,
    thresholds: z.object({
      source_score: count,
      receiver_score: count,
      score_gap: count,
      raw_gap: criteria,
    }),
    bounds: z.union([bounds, z.object({}).strict()]),
    eligible_count: count,
    recommendations: z.array(
      choice.extend({
        explanation,
        session_id: z.string(),
        source_hr_id: z.string(),
        rank: count.positive(),
      }),
    ),
  }),
})
export const handoffSchema = z.object({
  context_id: contextId,
  session,
  pending_mail: mail,
  source: workload.nullable(),
  after_source: workload.nullable(),
  spread_before: score,
  recommendation: z.enum([
    'review_assignment',
    'review_transfer',
    'insufficient_data',
    'keep_assignment',
  ]),
  choices: z.array(choice.extend({ version: z.string().min(1) })),
})

export type Snapshot = z.infer<typeof snapshotSchema>
export type Session = z.infer<typeof snapshotSession>
export type WorkReview = z.infer<typeof review>
export type Workload = z.infer<typeof workload>
export type HandoffPlan = z.infer<typeof handoffSchema>
export type HandoffChoice = z.infer<typeof choice>
