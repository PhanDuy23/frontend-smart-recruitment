import { createFileRoute } from '@tanstack/react-router'
import DashboardPage from '@/presentation/features/dashboard/DashboardPage'
import AdminPage from '@/presentation/features/admin'
import {
  workspaceSections,
  type WorkspaceSection,
} from '@/presentation/features/dashboard/config'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'

export const Route = createFileRoute('/_app/dashboard')({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    section?: string
    allocation?: string
    proposal?: string
    to?: string
  } => ({
    section:
      typeof search?.section === 'string' &&
      workspaceSections.some((s) => s.id === search.section)
        ? search.section
        : undefined,
    allocation:
      typeof search?.allocation === 'string' && search.allocation
        ? search.allocation
        : undefined,
    proposal:
      typeof search?.proposal === 'string' && search.proposal
        ? search.proposal
        : undefined,
    to:
      typeof search?.to === 'string' && search.to ? search.to : undefined,
  }),
  component: RouteComponent,
})

function RouteComponent() {
  const { user } = useAuth()
  const { section } = Route.useSearch()
  const isAdmin =
    user?.role?.id === Roles.ADMIN ||
    user?.role?.name?.toLowerCase() === 'admin'

  if (isAdmin && section === 'admin') {
    return <AdminPage />
  }

  return (
    <DashboardPage
      key={section || 'overview'}
      section={(section || 'overview') as WorkspaceSection}
    />
  )
}
