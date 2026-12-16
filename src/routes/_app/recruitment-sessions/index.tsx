import { createFileRoute } from '@tanstack/react-router'
import RecruitmentSessionsPage from '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { getRolePermissions } from '@/shared/permissions'

export const Route = createFileRoute('/_app/recruitment-sessions/')({
  component: RecruitmentSessionsIndexRoute,
})

function RecruitmentSessionsIndexRoute() {
  const { user } = useAuth()
  const { new_for_hr } = Route.useSearch()
  const { isHrManager } = getRolePermissions(user?.role)
  return (
    <RecruitmentSessionsPage
      key={isHrManager ? new_for_hr : 'list'}
      initialHrId={isHrManager ? new_for_hr : undefined}
    />
  )
}