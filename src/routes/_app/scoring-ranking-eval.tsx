import { createFileRoute } from '@tanstack/react-router'
import ScoringRankingEvalPage from '@/presentation/features/scoring-ranking-eval/ScoringRankingEvalPage'

export const Route = createFileRoute('/_app/scoring-ranking-eval')({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    session_id?: string
    k?: number
    positive_threshold?: number
  } => {
    const session_id =
      typeof search.session_id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(search.session_id)
        ? search.session_id
        : undefined

    let k: number | undefined
    if (typeof search.k === 'number') {
      k = Math.min(100, Math.max(1, Math.round(search.k)))
    } else if (typeof search.k === 'string') {
      const n = Number(search.k)
      if (Number.isFinite(n)) k = Math.min(100, Math.max(1, Math.round(n)))
    }

    let positive_threshold: number | undefined
    if (typeof search.positive_threshold === 'number') {
      positive_threshold = Math.min(3, Math.max(0, search.positive_threshold))
    } else if (typeof search.positive_threshold === 'string') {
      const n = Number(search.positive_threshold)
      if (Number.isFinite(n)) {
        positive_threshold = Math.min(3, Math.max(0, n))
      }
    }

    return { session_id, k, positive_threshold }
  },
  component: ScoringRankingEvalRoute,
})

function ScoringRankingEvalRoute() {
  const { session_id, k, positive_threshold } = Route.useSearch()
  return (
    <ScoringRankingEvalPage
      sessionId={session_id}
      initialK={k}
      initialPositiveThreshold={positive_threshold}
    />
  )
}