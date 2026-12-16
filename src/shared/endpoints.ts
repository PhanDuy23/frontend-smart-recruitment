const Prefix = 'api/v1'

export const Endpoints = {
  Auth: {
    LOGIN: `${Prefix}/auth/login`,
    LOGIN_WITH_GOOGLE: `${Prefix}/auth/google/login`,
    LOGIN_WITH_FACEBOOK: `${Prefix}/auth/facebook/login`,
    LOGOUT: `${Prefix}/auth/logout`,
    FORGOT_PASSWORD: `${Prefix}/auth/forgot/password`,
    CHANGE_PASSWORD: `${Prefix}/auth/change-password`,
    RESET_PASSWORD: `${Prefix}/auth/reset/password`,
    REFRESH_TOKEN: `${Prefix}/auth/refresh`,
    REGISTER: `${Prefix}/auth/email/register`,
    CONFIRM_EMAIL: `${Prefix}/auth/email/confirm`,
    ME: `${Prefix}/auth/me`,
  },
  Users: {
    ROOT: `${Prefix}/users`,
  },
  CV: {
    GET_ALL: `${Prefix}/cvs`,
    GET_BY_ID: (id: string) => `${Prefix}/cvs/${encodeURIComponent(id)}`,
    UPLOAD: `${Prefix}/cvs/upload`,
    FILTER: `${Prefix}/cvs/filter`,
    UPDATE: (id: string) => `${Prefix}/cvs/${encodeURIComponent(id)}`,
    UPDATE_NOTE: (id: string) => `${Prefix}/cvs/${encodeURIComponent(id)}/note`,
    UPDATE_STATUS: (id: string) =>
      `${Prefix}/cvs/${encodeURIComponent(id)}/status`,
    UPDATE_INTERVIEW_SCHEDULE: (id: string) =>
      `${Prefix}/cvs/${encodeURIComponent(id)}/interview-schedule`,
    DOWNLOAD_FILE: (id: string) =>
      `${Prefix}/cvs/${encodeURIComponent(id)}/file`,
    EXTRACTION_STATUS: (fileId: string) =>
      `${Prefix}/cvs/files/${encodeURIComponent(fileId)}/extraction`,
    EXTRACTION_CONFIRM: (fileId: string) =>
      `${Prefix}/cvs/files/${encodeURIComponent(fileId)}/extraction/confirm`,
    EXTRACTION_ENQUEUE: (fileId: string) =>
      `${Prefix}/cvs/files/${encodeURIComponent(fileId)}/extract`,
    EXTRACTION_ACCURACY: `${Prefix}/cvs/extraction-accuracy`,
    EXTRACTION_ACCURACY_BY_CV: (cvId: string) =>
      `${Prefix}/cvs/${encodeURIComponent(cvId)}/extraction-accuracy`,
  },
  Candidates: {
    ROOT: `${Prefix}/candidates`,
    UPDATE: (id: string) => `${Prefix}/candidates/${encodeURIComponent(id)}`,
  },
  RecruitmentSessions: {
    ROOT: `${Prefix}/recruitment-sessions`,
    OPTIONS: `${Prefix}/recruitment-sessions/options`,
  },
  Jobs: {
    HM_ROOT: `${Prefix}/hiring-manager/jds`,
    HR_MANAGER_ROOT: `${Prefix}/hr-manager/jds`,
  },
  EmailCv: {
    ROOT: `${Prefix}/email-cv`,
    CONNECTION: `${Prefix}/email-cv/connection`,
    OAUTH_START: `${Prefix}/email-cv/oauth/start`,
    SYNC: `${Prefix}/email-cv/sync`,
  },
  AvailabilitySchedules: {
    ROOT: `${Prefix}/availability-schedules`,
    BY_SESSION: (sessionId: string) =>
      `${Prefix}/availability-schedules/by-recruitment-session/${encodeURIComponent(sessionId)}`,
    DETAIL: (id: string) =>
      `${Prefix}/availability-schedules/${encodeURIComponent(id)}`,
  },
  EmailTemplates: {
    ROOT: `${Prefix}/email-templates`,
    VARIABLES: `${Prefix}/email-templates/variables`,
    DETAIL: (id: string) => `${Prefix}/email-templates/${encodeURIComponent(id)}`,
    DEFAULT: (id: string) =>
      `${Prefix}/email-templates/${encodeURIComponent(id)}/default`,
  },
  InterviewInvitations: {
    PREVIEW: (cvId: string) =>
      `${Prefix}/cvs/${encodeURIComponent(cvId)}/emails/interview-invitation/preview`,
    SEND: (cvId: string) => `${Prefix}/cvs/${encodeURIComponent(cvId)}/emails`,
    DRAFTS: (cvId: string) =>
      `${Prefix}/cvs/${encodeURIComponent(cvId)}/emails/drafts`,
    EMAILS: (cvId: string) => `${Prefix}/cvs/${encodeURIComponent(cvId)}/emails`,
    DETAIL: (cvId: string, emailId: string) =>
      `${Prefix}/cvs/${encodeURIComponent(cvId)}/emails/${encodeURIComponent(emailId)}`,
    DRAFT_ACTION: (cvId: string, emailId: string) =>
      `${Prefix}/cvs/${encodeURIComponent(cvId)}/emails/${encodeURIComponent(emailId)}/draft`,
    SEND_DRAFT: (cvId: string, emailId: string) =>
      `${Prefix}/cvs/${encodeURIComponent(cvId)}/emails/${encodeURIComponent(emailId)}/send`,
    CANCEL: (cvId: string, emailId: string) =>
      `${Prefix}/cvs/${encodeURIComponent(cvId)}/emails/${encodeURIComponent(emailId)}/cancel`,
    RETRY: (cvId: string, emailId: string) =>
      `${Prefix}/cvs/${encodeURIComponent(cvId)}/emails/${encodeURIComponent(emailId)}/retry`,
  },
  Notifications: {
    ROOT: `${Prefix}/notifications`,
    UNREAD_COUNT: `${Prefix}/notifications/unread-count`,
    READ_ALL: `${Prefix}/notifications/read-all`,
    MARK_READ: (id: string) =>
      `${Prefix}/notifications/${encodeURIComponent(id)}/read`,
    WS_PATH: `/${Prefix}/notifications/ws`,
  },
  Scoring: {
    RANKING_EVAL: `${Prefix}/scoring/ranking-eval`,
  },
  Offers: {
    ROOT: `${Prefix}/offers`,
    METRICS: `${Prefix}/offers/metrics`,
    BY_CV: (cvId: string) =>
      `${Prefix}/offers/by-cv/${encodeURIComponent(cvId)}`,
    DETAIL: (offerId: string) =>
      `${Prefix}/offers/${encodeURIComponent(offerId)}`,
    STATUS: (offerId: string) =>
      `${Prefix}/offers/${encodeURIComponent(offerId)}/status`,
  },
}
