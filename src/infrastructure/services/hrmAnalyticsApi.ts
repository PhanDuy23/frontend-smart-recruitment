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

export interface HrKpiActivityMetrics {
  cv_screened: number
  candidates_contacted: number
  interviews_scheduled: number
  interviews_evaluated: number
}

export interface HrKpiOutcomeMetrics {
  interview_passed: number
  offers_sent: number
  offers_accepted: number
  hired: number
}

export interface HrKpiRates {
  interview_pass_rate: number | null
  offer_accept_rate: number | null
}

export interface HrKpiSummary {
  activity: HrKpiActivityMetrics
  outcome: HrKpiOutcomeMetrics
  rates: HrKpiRates
}

export interface HrKpiOption {
  id: string
  fullname: string
  email: string
  is_active: boolean
}

export interface HrKpiRow extends HrKpiSummary {
  hr_id: string
  fullname: string
  email: string
  is_active: boolean
}

export interface HrKpiReport {
  generated_at: string
  month: string
  timezone: string
  selected_hr_id: string | null
  hr_options: HrKpiOption[]
  summary: HrKpiSummary
  by_hr: HrKpiRow[]
}

export async function getHrKpiReport(
  month: string,
  hrId?: string,
  signal?: AbortSignal,
) {
  const params: Record<string, string> = { month }
  if (hrId) params.hr_id = hrId
  const result = await HttpClient.getAxiosInstance().get<{
    data: HrKpiReport
  }>('api/v1/dashboard/hr-manager/kpi-report', {
    params,
    signal,
  })
  return result.data.data
}
