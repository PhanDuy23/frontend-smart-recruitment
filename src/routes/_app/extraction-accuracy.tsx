import { createFileRoute } from '@tanstack/react-router'
import ExtractionAccuracyPage from '@/presentation/features/extraction-accuracy/ExtractionAccuracyPage'

export const Route = createFileRoute('/_app/extraction-accuracy')({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    session_id?: string
    cv_id?: string
    months_tolerance?: number
  } => {
    const session_id =
      typeof search.session_id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(search.session_id)
        ? search.session_id
        : undefined
    const cv_id =
      typeof search.cv_id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(search.cv_id)
        ? search.cv_id
        : undefined
    let months_tolerance: number | undefined
    if (typeof search.months_tolerance === 'number') {
      months_tolerance = Math.min(12, Math.max(0, search.months_tolerance))
    } else if (typeof search.months_tolerance === 'string') {
      const n = Number(search.months_tolerance)
      if (Number.isFinite(n)) {
        months_tolerance = Math.min(12, Math.max(0, Math.round(n)))
      }
    }
    return { session_id, cv_id, months_tolerance }
  },
  component: ExtractionAccuracyRoute,
})

function ExtractionAccuracyRoute() {
  const { session_id, cv_id, months_tolerance } = Route.useSearch()
  return (
    <ExtractionAccuracyPage
      sessionId={session_id}
      initialCvId={cv_id}
      initialMonthsTolerance={months_tolerance ?? 2}
    />
  )
}