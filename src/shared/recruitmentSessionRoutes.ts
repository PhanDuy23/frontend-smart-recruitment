/** UUID v4-style recruitment session id (matches backend ids). */
export const RECRUITMENT_SESSION_ID_RE =
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function parseRecruitmentSessionId(
  value: unknown,
): string | undefined {
  return typeof value === 'string' && RECRUITMENT_SESSION_ID_RE.test(value)
    ? value
    : undefined
}

export const recruitmentSessionsIndexRoute = '/recruitment-sessions' as const
export const recruitmentSessionDetailRoute =
  '/recruitment-sessions/$sessionId' as const

export function recruitmentSessionDetailLink(sessionId: string) {
  return {
    to: recruitmentSessionDetailRoute,
    params: { sessionId },
  } as const
}