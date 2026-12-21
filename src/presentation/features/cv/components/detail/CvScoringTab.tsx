// Tab chấm điểm AI và giải thích kết quả đánh giá trong chi tiết CV.
import { useEffect, useState } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { CvScoringPanel } from './CvScoringPanel'

export interface CvScoringTabProps {
  cv: CVDetail
  isActive: boolean
  onHydrated?: (fresh: CVDetail) => void
}

export function CvScoringTab({
  cv,
  isActive,
  onHydrated,
}: CvScoringTabProps) {
  const { cvRepository } = useRepository()
  const [detailedCv, setDetailedCv] = useState<CVDetail>(cv)
  const [isLoadingScore, setIsLoadingScore] = useState(false)

  useEffect(() => {
    setDetailedCv(cv)
  }, [cv])

  useEffect(() => {
    if (!isActive || !cv.id) return
    if (cv._hydratedFull) return
    if (cv.score?.component_scores && cv.score?.weights_used) return

    let active = true
    setIsLoadingScore(true)
    cvRepository
      .getCvDetail(cv.id)
      .then((fresh) => {
        if (!active || !fresh) return
        setDetailedCv(fresh)
        onHydrated?.(fresh)
      })
      .catch(() => {
        // Keep summary cv data as fallback
      })
      .finally(() => {
        if (active) setIsLoadingScore(false)
      })

    return () => {
      active = false
    }
  }, [
    isActive,
    cv.id,
    cv._hydratedFull,
    cv.score?.component_scores,
    cv.score?.weights_used,
    cvRepository,
    onHydrated,
  ])

  return (
    <CvScoringPanel cv={detailedCv} isLoadingScore={isLoadingScore} />
  )
}