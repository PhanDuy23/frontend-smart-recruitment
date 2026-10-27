import { createFileRoute } from '@tanstack/react-router'
import HiringManagerPage from '@/presentation/features/hiring-manager'

export const Route = createFileRoute('/_app/job-descriptions')({
  component: JobDescriptionsRoute,
})

function JobDescriptionsRoute() {
  return <HiringManagerPage />
}
