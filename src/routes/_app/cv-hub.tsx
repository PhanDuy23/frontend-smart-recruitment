import { createFileRoute } from '@tanstack/react-router'
import CVHubPage from '@/presentation/features/cv'

export const Route = createFileRoute('/_app/cv-hub')({
  component: RouteComponent,
})

function RouteComponent() {
  return <CVHubPage />
}
