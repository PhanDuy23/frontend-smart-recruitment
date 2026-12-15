import { createFileRoute } from '@tanstack/react-router'
import GeminiUsageStatsPage from '@/presentation/features/gemini-usage/GeminiUsageStatsPage'

export const Route = createFileRoute('/_app/gemini-usage')({
  component: RouteComponent,
})

function RouteComponent() {
  return <GeminiUsageStatsPage />
}