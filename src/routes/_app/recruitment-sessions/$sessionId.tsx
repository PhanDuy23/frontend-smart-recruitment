import { createFileRoute, redirect } from '@tanstack/react-router'
import RecruitmentSessionsPage from '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { getRolePermissions } from '@/shared/permissions'
import {
  parseRecruitmentSessionId,
  recruitmentSessionsIndexRoute,
} from '@/shared/recruitmentSessionRoutes'

export const Route = createFileRoute('/_app/recruitment-sessions/$sessionId')({
  beforeLoad: ({ params }) => {
    if (!parseRecruitmentSessionId(params.sessionId)) {
      throw redirect({ to: recruitmentSessionsIndexRoute, replace: true })
    }
  },
  component: RecruitmentSessionDetailRoute,
})

function RecruitmentSessionDetailRoute() {
  const { user } = useAuth()
  const { sessionId } = Route.useParams()
  const { new_for_hr } = Route.useSearch()
  const { isHrManager } = getRolePermissions(user?.role)
  return (
    <RecruitmentSessionsPage
      key={sessionId}
      initialSessionId={sessionId}
      initialHrId={isHrManager ? new_for_hr : undefined}
    />
  )
}