import {
  Outlet,
  createFileRoute,
  redirect,
} from '@tanstack/react-router'
import {
  parseRecruitmentSessionId,
  recruitmentSessionDetailRoute,
} from '@/shared/recruitmentSessionRoutes'

export const Route = createFileRoute('/_app/recruitment-sessions')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { session_id?: string; new_for_hr?: string } => ({
    new_for_hr: parseRecruitmentSessionId(search.new_for_hr),
    session_id: parseRecruitmentSessionId(search.session_id),
  }),
  beforeLoad: ({ search, location }) => {
    const legacySessionId = search.session_id
    const onLegacyListUrl =
      location.pathname === '/recruitment-sessions' ||
      location.pathname === '/recruitment-sessions/'

    if (legacySessionId && onLegacyListUrl) {
      throw redirect({
        to: recruitmentSessionDetailRoute,
        params: { sessionId: legacySessionId },
        search: search.new_for_hr
          ? { new_for_hr: search.new_for_hr }
          : {},
        replace: true,
      })
    }
  },
  component: () => <Outlet />,
})