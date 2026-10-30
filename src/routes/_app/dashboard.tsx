import { createFileRoute } from '@tanstack/react-router'
import WorkspacePage from '@/presentation/features/workspace/WorkspacePage'
import AdminPage from '@/presentation/features/admin'
import {
  workspaceSections,
  type WorkspaceSection,
} from '@/presentation/features/workspace/config'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'

export const Route = createFileRoute('/_app/dashboard')({
  validateSearch: (search: Record<string, unknown>): { section?: string } => ({
    section:
      typeof search?.section === 'string' &&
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

  if (isAdmin && (!section || section === 'admin')) {
    return <AdminPage />
  }

  return (
    <WorkspacePage
      key={section || 'overview'}
      section={(section || 'overview') as WorkspaceSection}
    />
  )
}
