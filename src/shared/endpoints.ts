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
    CREATE: `${Prefix}/users`,
    UPDATE: `${Prefix}/users`,
    DELETE: `${Prefix}/users`,
    GET_ALL: `${Prefix}/users`,
    GET: `${Prefix}/users`,
  },
  CV: {
    GET_ALL: `${Prefix}/cvs`,
    GET_BY_ID: `${Prefix}/cvs`,
    UPLOAD: `${Prefix}/cvs/upload`,
    FILTER: `${Prefix}/cvs/filter`,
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
    INTAKE: `${Prefix}/email-cv/intake`,
    INTAKE_SESSIONS: `${Prefix}/email-cv/intake/sessions`,
  },
}
