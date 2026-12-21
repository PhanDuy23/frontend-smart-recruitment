// Cấu hình staleTime/gcTime và hàm invalidate cache cho danh sách CV.
import { type QueryClient } from '@tanstack/react-query'
import { Endpoints } from '@/shared/endpoints'
import { queryKeys } from '@/shared/queryKeys'

/** Shared freshness window (2 min) & memory retention (10 min) for CV lists. */
export const CV_LIST_STALE_TIME = 2 * 60_000
export const CV_LIST_GC_TIME = 10 * 60_000

/**
 * Invalidates all cached CV list queries (`Endpoints.CV.FILTER` key prefix)
 * across Sessions, Interviews, Offers, Archive, and Interviewer Dashboard.
 */
export function invalidateCvListCaches(
  queryClient: QueryClient,
  options?: {
    skipKey?: readonly unknown[]
    refetchType?: 'active' | 'inactive' | 'all' | 'none'
  },
) {
  const skipSerialized = options?.skipKey
    ? JSON.stringify(options.skipKey)
    : null

  void queryClient.invalidateQueries({
    refetchType: options?.refetchType,
    predicate: (query) => {
      const first = query.queryKey?.[0]
      if (typeof first !== 'string' || !first.includes(Endpoints.CV.FILTER)) {
        return false
      }
      if (skipSerialized && JSON.stringify(query.queryKey) === skipSerialized) {
        return false
      }
      return true
    },
  })
  void queryClient.invalidateQueries({
    queryKey: queryKeys.operations.snapshot(),
    refetchType: options?.refetchType,
  })
}
