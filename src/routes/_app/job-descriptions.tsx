import { createFileRoute } from '@tanstack/react-router'
import { JobDescriptionsPage } from '@/presentation/features/job-descriptions'

export const Route = createFileRoute('/_app/job-descriptions')({
  component: JobDescriptionsRoute,
})

function JobDescriptionsRoute() {
  return <JobDescriptionsPage />
}
