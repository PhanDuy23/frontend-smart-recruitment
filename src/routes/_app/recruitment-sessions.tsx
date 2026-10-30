import { createFileRoute } from '@tanstack/react-router'
import RecruitmentSessionsPage from '@/presentation/features/recruitment-sessions/RecruitmentSessionsPage'

export const Route = createFileRoute('/_app/recruitment-sessions')({
  component: RecruitmentSessionsRoute,
})

function RecruitmentSessionsRoute() {
  return <RecruitmentSessionsPage />
}

