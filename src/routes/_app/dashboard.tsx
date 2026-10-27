import { createFileRoute } from '@tanstack/react-router'
import DashboardPage from '@/presentation/features/dashboard'
import WorkspacePage from '@/presentation/features/workspace/WorkspacePage'
import {
  workspaceSections,
  type WorkspaceSection,
} from '@/presentation/features/workspace/config'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'

export const Route = createFileRoute('/_app/dashboard')({
  validateSearch: (search: Record<string, unknown>): { section?: string } => ({
    section:
      typeof search.section === 'string' &&
      workspaceSections.some((s) => s.id === search.section)
        ? search.section
        : undefined,
  }),
  component: RouteComponent,
})
function RouteComponent() {
  const { user } = useAuth()
  const { section } = Route.useSearch()
  const isAdmin =
    user?.role?.id === Roles.ADMIN ||
    user?.role?.name?.toLowerCase() === 'admin'
  return isAdmin ? (
    <DashboardPage />
  ) : (
    <WorkspacePage
      key={section || 'overview'}
      section={(section || 'overview') as WorkspaceSection}
    />
  )
}
