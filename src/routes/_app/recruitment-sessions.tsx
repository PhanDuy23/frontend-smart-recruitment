import { createFileRoute } from '@tanstack/react-router'
import RecruitmentSessionsPage from '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { getRolePermissions } from '@/shared/permissions'

export const Route = createFileRoute('/_app/recruitment-sessions')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { session_id?: string; new_for_hr?: string } => ({
    new_for_hr:
      typeof search.new_for_hr === 'string' &&
      /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(search.new_for_hr)
        ? search.new_for_hr
        : undefined,
    session_id:
      typeof search.session_id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(search.session_id)
        ? search.session_id
        : undefined,
  }),
  component: RecruitmentSessionsRoute,
})

function RecruitmentSessionsRoute() {
  const { user } = useAuth()
  const { session_id, new_for_hr } = Route.useSearch()
  const { isHrManager } = getRolePermissions(user?.role)
  return (
    <RecruitmentSessionsPage
      key={isHrManager ? new_for_hr : undefined}
      initialSessionId={isHrManager ? session_id : undefined}
      initialHrId={isHrManager ? new_for_hr : undefined}
    />
  )
}
