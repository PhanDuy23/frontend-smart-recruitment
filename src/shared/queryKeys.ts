import { Endpoints } from '@/shared/endpoints'

export interface UsersListQueryKeyParams {
  page: number
  pageSize: number
  search: string
  role: string
  isActive?: boolean
}

export const queryKeys = {
  auth: {
    me: () => [Endpoints.Auth.ME] as const,
  },
  users: {
    all: () => ['USERS_LIST'] as const,
    list: (params: UsersListQueryKeyParams) =>
      [
        'USERS_LIST',
        params.page,
        params.pageSize,
        params.search,
        params.role,
        params.isActive,
      ] as const,
  },
  cvs: {
    /** Every CV list key keeps `Endpoints.CV.FILTER` as element `[0]` for `invalidateCvListCaches`. */
    archive: (sessionId: string) =>
      [Endpoints.CV.FILTER, 'archive', sessionId] as const,
    interviewerDashboard: () =>
      [Endpoints.CV.FILTER, 'interviewer-dashboard'] as const,
    interviewSchedule: (scope: string) =>
      [Endpoints.CV.FILTER, 'interview-schedule', scope] as const,
    availabilityOverlay: () =>
      [Endpoints.CV.FILTER, 'availability-overlay'] as const,
    offers: (sessionId: string) =>
      [Endpoints.CV.FILTER, 'offers', sessionId] as const,
  },
  sessions: {
    list: (initialSessionId?: string) =>
      ['recruitment-sessions', initialSessionId ?? 'all'] as const,
    options: () => ['recruitment-session-options'] as const,
    archiveList: () => ['archive-sessions'] as const,
    interviewList: () => ['interview-sessions'] as const,
    offerList: () => ['offer-sessions'] as const,
    hrDashboard: () => ['hr-dashboard-sessions'] as const,
    hmDashboard: () => ['hm-dashboard-sessions'] as const,
  },
  availability: {
    mine: () => ['my-availability-schedules'] as const,
    bySession: (sessionId: string) =>
      ['session-availability-schedules', sessionId] as const,
  },
  operations: {
    snapshot: () => ['recruitment-operations'] as const,
    signals: () => ['operations-process-signals'] as const,
    handoff: (sessionId: string) => ['session-handoff', sessionId] as const,
  },
  processIntelligence: {
    portfolio: () => ['pi-portfolio'] as const,
    sessionChoices: () => ['pi-session-choices'] as const,
    group: (scope: string | readonly string[]) => ['pi-group', scope] as const,
    session: (id: string) => ['pi-session', id] as const,
    investigation: (runId: string) => ['pi-investigation', runId] as const,
    investigationHistory: () => ['pi-investigation-history'] as const,
  },
  jds: {
    hmAll: () => ['hm-jds'] as const,
    hmDetail: (id: string) => ['hm-jd', id] as const,
    hrmAll: () => ['hrm-jds'] as const,
    hmDashboard: () => ['hm-dashboard-jds'] as const,
    pdf: (role: string, id: string, updatedAt: string) =>
      ['jd-pdf', role, id, updatedAt] as const,
  },
  reports: {
    hrKpi: (month: string, hrId: string) =>
      ['hr-kpi-report', month, hrId || 'ALL'] as const,
  },
  extractionAccuracy: {
    session: (sessionId: string, monthsTolerance: number) =>
      [
        Endpoints.CV.EXTRACTION_ACCURACY,
        sessionId,
        monthsTolerance,
      ] as const,
    cv: (cvId: string, monthsTolerance: number) =>
      [
        Endpoints.CV.EXTRACTION_ACCURACY_BY_CV(cvId),
        monthsTolerance,
      ] as const,
  },
  scoringRankingEval: {
    session: (
      sessionId: string,
      k: number,
      positiveThreshold: number,
    ) =>
      [
        Endpoints.Scoring.RANKING_EVAL,
        sessionId,
        k,
        positiveThreshold,
      ] as const,
    sessionCvs: (sessionId: string) =>
      [Endpoints.CV.FILTER, 'scoring-ranking-eval-cvs', sessionId] as const,
  },
}
