import HttpClient from '@/infrastructure/http/HttpClient'

export type AnalyticsPeriod = 'week' | 'month' | 'year'
export interface HrmAnalytics {
  generated_at: string
  start: string
  period: AnalyticsPeriod
  timezone: string
  bucket: 'day' | 'month'
  activity: { date: string; count: number }[]
  offers: { date: string; count: number }[]
  states: { status: string; count: number }[]
}
export async function getHrmAnalytics(
  period: AnalyticsPeriod,
  signal?: AbortSignal,
) {
  const result = await HttpClient.getAxiosInstance().get<{
    data: HrmAnalytics
  }>('api/v1/dashboard/hr-manager/analytics', {
    params: { period },
    signal,
  })
  return result.data.data
}

export type DashboardWorkload = {
  tasks: {
    kind: string
    label: string
    count: number
    priority: number
    destination: 'requests' | 'positions' | 'offers'
  }[]
}
export async function getHrmWorkload(signal?: AbortSignal) {
  const result = await HttpClient.getAxiosInstance().get<{
    data: DashboardWorkload
  }>('api/v1/dashboard/hr-manager/workload', { signal })
  return result.data.data
}
