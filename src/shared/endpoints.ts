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
    CREATE: `${Prefix}/users/`,
    UPDATE: `${Prefix}/users`,
    DELETE: `${Prefix}/users`,
    GET_ALL: `${Prefix}/users/`,
    GET: `${Prefix}/users`,
  },
  CV: {
    GET_ALL: `${Prefix}/cvs`,
    GET_BY_ID: `${Prefix}/cvs`,
    UPLOAD: `${Prefix}/cvs/upload`,
    FILTER: `${Prefix}/cvs/filter`,
  },
}
