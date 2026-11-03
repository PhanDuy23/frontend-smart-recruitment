import { createFileRoute } from '@tanstack/react-router'
import RecruitmentSessionsPage from '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'

export const Route = createFileRoute('/_app/recruitment-sessions')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { sessionId?: string } => ({
    sessionId:
      typeof search.sessionId === 'string' &&
      /^[0-9a-f-]{36}$/i.test(search.sessionId)
        ? search.sessionId
        : undefined,
  }),
  component: RecruitmentSessionsRoute,
})

function RecruitmentSessionsRoute() {
  return <RecruitmentSessionsPage />
}
