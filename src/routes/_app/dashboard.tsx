import { createFileRoute } from '@tanstack/react-router'
import WorkspacePage from '@/presentation/features/workspace/WorkspacePage'
import {
  workspaceSections,
  type WorkspaceSection,
} from '@/presentation/features/workspace/config'

export const Route = createFileRoute('/_app/dashboard')({
  validateSearch: (search?: Record<string, unknown>): { section?: string } => ({
    section:
      search &&
      typeof search.section === 'string' &&
      workspaceSections.some((s) => s.id === search.section)
        ? search.section
        : undefined,
  }),
  component: RouteComponent,
})

function RouteComponent() {
  const { section } = Route.useSearch()
  return (
    <WorkspacePage
      key={section || 'overview'}
      section={(section || 'overview') as WorkspaceSection}
    />
  )
}
