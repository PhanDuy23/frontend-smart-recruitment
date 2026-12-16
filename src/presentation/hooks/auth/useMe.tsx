import { useMemo } from 'react'
import { authApi } from '@/infrastructure/services/authApi'
import { queryKeys } from '@/shared/queryKeys'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { normalizeUser } from './useLogin'

export interface MeResponse {
  result?: any
  data?: any
  success?: boolean
}

export const getMeQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.auth.me(),
    queryFn: ({ signal }) => authApi.getMe<MeResponse>(signal),
    retry: false,
  })

export const useMe = (
  options?: Partial<ReturnType<typeof getMeQueryOptions>>,
) => {
  const query = useQuery({
    ...getMeQueryOptions(),
    ...options,
  })

  const rawUser = query.data?.data ?? query.data?.result ?? null
  const normalized = useMemo(
    () => (rawUser ? normalizeUser(rawUser) : null),
    [rawUser],
  )

  return {
    data: query.data,
    error: query.error,
    isError: query.isError,
    isFetching: query.isFetching,
    isLoading: query.isLoading,
    isSuccess: query.isSuccess,
    refetch: query.refetch,
    result: normalized,
  }
}
