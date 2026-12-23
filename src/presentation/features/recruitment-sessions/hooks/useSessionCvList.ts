// Hook quản lý state lọc, phân trang, chọn hàng loạt và gọi API danh sách CV trong phiên.
import { useCallback, useMemo, useState } from 'react'
import { keepPreviousData, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import {
  type CVDetail,
  type CVFilterRequest,
  type CVFilterResponse,
  type CvStatus,
} from '@/domain/models/CV'
import { type RecruitmentSession } from '@/domain/models/RecruitmentSession'
import { Endpoints } from '@/shared/endpoints'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
  invalidateCvListCaches,
} from '@/presentation/features/cv/cvQueryCache'
import {
  SESSION_CV_DEFAULT_FILTER_STATE,
  buildFilterRequest,
  expandSelectedStatuses,
  type CVFilterFormState,
} from '@/presentation/features/cv/cvHelpers'

export function useSessionCvList({
  activeSessionId,
  sessionsQueryKey,
}: {
  activeSessionId: string | null
  sessionsQueryKey: readonly unknown[]
}) {
  const queryClient = useQueryClient()
  const { cvRepository } = useRepository()

  const [cvFilters, setCvFilters] = useState<CVFilterFormState>(
    SESSION_CV_DEFAULT_FILTER_STATE,
  )
  const [cvPage, setCvPage] = useState(1)
  const [cvPageSize, setCvPageSize] = useState(10)

  const cvFilterRequestBody: CVFilterRequest = useMemo(
    () =>
      activeSessionId
        ? buildFilterRequest(cvFilters, cvPage, cvPageSize, activeSessionId)
        : { page: 1, page_size: 10, expand: 'basic' },
    [cvFilters, cvPage, cvPageSize, activeSessionId],
  )

  const {
    data: cvFilterResponse,
    isLoading: loadingCvs,
    isFetching: isFetchingCvs,
    isError: isCvFilterError,
    error: cvFilterError,
    refetch: refetchBasicCvs,
  } = cvRepository.filter(cvFilterRequestBody, {
    enabled: Boolean(activeSessionId),
    retry: 1,
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const basicCvs = useMemo(() => {
    const raw = cvFilterResponse?.data ?? []
    const seen = new Set<string>()
    return raw.filter((cv) => {
      if (seen.has(cv.id)) return false
      seen.add(cv.id)
      return true
    })
  }, [cvFilterResponse])

  const basicCvIds = useMemo(() => basicCvs.map((cv) => cv.id), [basicCvs])
  const basicCvIdsKey = useMemo(() => basicCvIds.join('\0'), [basicCvIds])
  const totalCvs = cvFilterResponse?.pagination?.total ?? 0

  const phase2HydrateRequest: CVFilterRequest = useMemo(() => {
    const ids =
      basicCvIdsKey.length > 0 ? basicCvIdsKey.split('\0') : ([] as string[])
    return {
      recruitment_session_id: activeSessionId ?? undefined,
      page: 1,
      page_size: Math.max(ids.length, 1),
      expand: 'full',
      cv: ids.length > 0 ? { ids } : undefined,
    }
  }, [activeSessionId, basicCvIdsKey])

  const {
    data: hydratedResponse,
    isFetching: isFetchingHydrated,
    isStale: isHydratedStale,
    refetch: refetchHydratedCvs,
  } = cvRepository.filter(phase2HydrateRequest, {
    enabled: Boolean(
      activeSessionId && basicCvIdsKey.length > 0 && !isFetchingCvs,
    ),
    retry: 0,
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const isHydratedFresh = !isFetchingHydrated && !isHydratedStale

  const sessionCvs = useMemo(() => {
    const hydratedById = new Map<string, CVDetail>()
    for (const fullItem of hydratedResponse?.data ?? []) {
      hydratedById.set(fullItem.id, fullItem)
    }
    return basicCvs.map((basic) => {
      const full = hydratedById.get(basic.id)
      if (!full) return basic
      return {
        ...full,
        // List summary comes from phase-1 filter (`expand: basic`), not full hydration.
        summary: basic.summary,
        jd_match: full.jd_match ?? basic.jd_match ?? null,
        final_score: full.final_score ?? basic.final_score ?? null,
        // Chỉ đánh dấu đã hydrate đầy đủ khi pha 2 đã tải xong và chưa bị đánh dấu stale/invalidated.
        _hydratedFull: isHydratedFresh,
      }
    })
  }, [basicCvs, hydratedResponse, isHydratedFresh])

  const refetchSessionCvs = useCallback(async () => {
    invalidateCvListCaches(queryClient, { refetchType: 'none' })
    const res = await refetchBasicCvs()
    const seen = new Set<string>()
    const nextIds: string[] = []
    for (const c of res.data?.data ?? []) {
      if (!seen.has(c.id)) {
        seen.add(c.id)
        nextIds.push(c.id)
      }
    }
    const nextIdsKey = nextIds.join('\0')
    // Chỉ await refetch khi danh sách ID trùng query key hiện tại; nếu ID đổi, phase2HydrateRequest mới sẽ tự chạy.
    if (nextIds.length > 0 && nextIdsKey === basicCvIdsKey) {
      await refetchHydratedCvs()
    }
  }, [queryClient, refetchBasicCvs, basicCvIdsKey, refetchHydratedCvs])

  const applyCvChangeLocally = useCallback(
    (
      targetIds: string[],
      nextStatus?: CvStatus | string | null,
      updatedCv?: CVDetail,
    ) => {
      if (targetIds.length === 0) return

      const idSet = new Set(targetIds)
      const cvFilterQueryKey = [
        Endpoints.CV.FILTER,
        'POST',
        cvFilterRequestBody,
      ] as const
      const hydrateQueryKey = [
        Endpoints.CV.FILTER,
        'POST',
        phase2HydrateRequest,
      ] as const
      const prevBasic =
        queryClient.getQueryData<CVFilterResponse<CVDetail>>(cvFilterQueryKey)
      const prevHydrated =
        queryClient.getQueryData<CVFilterResponse<CVDetail>>(hydrateQueryKey)

      const resolvedStatus = (updatedCv?.status ?? nextStatus) as
        | CvStatus
        | undefined
      const expandedFilterUpper = new Set(
        expandSelectedStatuses(cvFilters.statuses).map((s) =>
          String(s).toUpperCase(),
        ),
      )
      const nextStatusUpper = resolvedStatus
        ? String(resolvedStatus).toUpperCase()
        : ''

      const matchesCurrentStatusFilter =
        !resolvedStatus ||
        expandedFilterUpper.size === 0 ||
        expandedFilterUpper.has(nextStatusUpper)

      // Mark background caches stale first so freshly written setQueryData below stays valid.
      invalidateCvListCaches(queryClient, {
        skipKey: cvFilterQueryKey,
        refetchType: 'none',
      })

      const patchItem = (item: CVDetail): CVDetail => {
        if (!idSet.has(item.id)) return item
        if (updatedCv && updatedCv.id === item.id) {
          return {
            ...item,
            ...updatedCv,
            jd_match: updatedCv.jd_match ?? item.jd_match ?? null,
            final_score: updatedCv.final_score ?? item.final_score ?? null,
          }
        }
        return resolvedStatus ? { ...item, status: resolvedStatus } : item
      }

      const previousStatuses = new Map<string, string>()
      for (const item of sessionCvs) {
        if (idSet.has(item.id)) {
          previousStatuses.set(
            item.id,
            String(item.status || '').toUpperCase(),
          )
        }
      }

      if (prevBasic) {
        let nextData: CVDetail[]
        let nextTotal = prevBasic.pagination?.total ?? prevBasic.data.length

        if (matchesCurrentStatusFilter) {
          nextData = prevBasic.data.map(patchItem)
        } else {
          const beforeCount = prevBasic.data.length
          nextData = prevBasic.data.filter((item) => !idSet.has(item.id))
          const removedCount = beforeCount - nextData.length
          nextTotal = Math.max(0, nextTotal - removedCount)
        }

        const remainingIds: string[] = []
        const seen = new Set<string>()
        for (const item of nextData) {
          if (!seen.has(item.id)) {
            seen.add(item.id)
            remainingIds.push(item.id)
          }
        }

        if (matchesCurrentStatusFilter && prevHydrated) {
          queryClient.setQueryData<CVFilterResponse<CVDetail>>(hydrateQueryKey, {
            ...prevHydrated,
            data: prevHydrated.data.map(patchItem),
          })
        } else if (
          !matchesCurrentStatusFilter &&
          prevHydrated &&
          remainingIds.length > 0
        ) {
          const remainingIdSet = new Set(remainingIds)
          const remainingHydrated = prevHydrated.data.filter((item) =>
            remainingIdSet.has(item.id),
          )
          if (remainingHydrated.length === remainingIds.length) {
            const nextHydrateBody: CVFilterRequest = {
              recruitment_session_id: activeSessionId ?? undefined,
              page: 1,
              page_size: Math.max(remainingIds.length, 1),
              expand: 'full',
              cv: { ids: remainingIds },
            }
            queryClient.setQueryData<CVFilterResponse<CVDetail>>(
              [Endpoints.CV.FILTER, 'POST', nextHydrateBody],
              {
                ...prevHydrated,
                data: remainingHydrated,
                pagination: {
                  ...prevHydrated.pagination,
                  total: remainingHydrated.length,
                  page_size: Math.max(remainingIds.length, 1),
                },
              },
            )
          }
        }

        queryClient.setQueryData<CVFilterResponse<CVDetail>>(cvFilterQueryKey, {
          ...prevBasic,
          data: nextData,
          pagination: {
            ...prevBasic.pagination,
            total: nextTotal,
          },
        })
      }

      if (activeSessionId && nextStatusUpper) {
        let pendingDelta = 0
        let hiredDelta = 0
        for (const prevUpper of previousStatuses.values()) {
          const wasPending = prevUpper === 'ACTIVE' || prevUpper === 'DRAFT'
          const isPending =
            nextStatusUpper === 'ACTIVE' || nextStatusUpper === 'DRAFT'
          if (wasPending && !isPending) pendingDelta -= 1
          else if (!wasPending && isPending) pendingDelta += 1

          const wasHired = prevUpper === 'HIRED'
          const isHired = nextStatusUpper === 'HIRED'
          if (!wasHired && isHired) hiredDelta += 1
          else if (wasHired && !isHired) hiredDelta -= 1
        }
        if (pendingDelta !== 0 || hiredDelta !== 0) {
          queryClient.setQueryData<RecruitmentSession[]>(
            sessionsQueryKey,
            (prev = []) =>
              prev.map((s) =>
                s.id === activeSessionId
                  ? {
                      ...s,
                      pending_cv_count: Math.max(
                        0,
                        s.pending_cv_count + pendingDelta,
                      ),
                      hired_count: Math.max(0, s.hired_count + hiredDelta),
                    }
                  : s,
              ),
          )
        }
      }
    },
    [
      activeSessionId,
      cvFilterRequestBody,
      cvFilters.statuses,
      phase2HydrateRequest,
      queryClient,
      sessionCvs,
      sessionsQueryKey,
    ],
  )

  const handleCvFiltersChange = useCallback((next: CVFilterFormState) => {
    setCvFilters(next)
    setCvPage(1)
  }, [])

  const resetCvFilters = useCallback(() => {
    setCvFilters(SESSION_CV_DEFAULT_FILTER_STATE)
    setCvPage(1)
  }, [])

  return {
    cvFilters,
    setCvFilters,
    cvPage,
    setCvPage,
    cvPageSize,
    setCvPageSize,
    sessionCvs,
    totalCvs,
    loadingCvs,
    isFetchingCvs,
    isCvFilterError,
    cvFilterError,
    refetchSessionCvs,
    applyCvChangeLocally,
    handleCvFiltersChange,
    resetCvFilters,
  }
}
