import { useMemo } from 'react'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { normalizeUser } from './useLogin'

export interface MeResponse {
  result?: any
  data?: any
  success?: boolean
}

export const getMeQueryOptions = () =>
  queryOptions({
    queryKey: [Endpoints.Auth.ME],
    queryFn: async () => {
      const response = await HttpClient.getAxiosInstance().get<MeResponse>(
        Endpoints.Auth.ME,
      )

      return response?.data
    },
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
