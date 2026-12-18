import type { QueryClient } from '@tanstack/react-query'
import { queryKeys } from './queryKeys'

const progressKeys = new Set([
  'recruitment-sessions',
  'hrm-dashboard-sessions',
  'hrm-jd-session-summaries',
  queryKeys.sessions.hrDashboard()[0],
  queryKeys.sessions.hmDashboard()[0],
  queryKeys.sessions.archiveList()[0],
  queryKeys.sessions.interviewList()[0],
  queryKeys.sessions.offerList()[0],
  queryKeys.operations.snapshot()[0],
  queryKeys.operations.handoff('')[0],
])

// A single transfer can change the source, receiver and ranking of other sessions.
export function invalidateRecruitment(
  client: QueryClient,
  includeOptions = false,
) {
  return client.invalidateQueries({
    predicate: ({ queryKey: [key] }) =>
      typeof key === 'string' &&
      (progressKeys.has(key) ||
        (includeOptions &&
          (key === queryKeys.sessions.options()[0] || key === 'rs-options'))),
  })
}
