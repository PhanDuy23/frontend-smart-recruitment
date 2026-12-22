export interface Role {
  id: number
  name: string
}

export interface User {
  id: number | string
  email: string
  username?: string
  fullname?: string
  socialId?: string
  firstName?: string
  lastName?: string
  gender?: string
  is_active?: boolean
  is_verified?: boolean
  avatar_url?: string | null
  phone_number?: string | null
  provider?: string
  role?: Role | null
}

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginWithGoogleRequest {
  idToken: string
}

export interface LoginWithFacebookRequest {
  accessToken: string
}

export interface LoginResponse {
  userId?: number | string
  token?: string
  access_token?: string
  token_type?: string
  expires_in?: number
  refreshToken?: string
  isPasswordChangeRequired?: boolean
  tokenExpires?: number
  user: User
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface RefreshTokenResponse extends LoginResponse {}

export interface ChangePasswordRequest {
  current_password?: string
  new_password?: string
  confirm_password?: string
  currentPassword?: string
  newPassword?: string
  confirmPassword?: string
}

export interface ResetPasswordRequest {
  hash: string
  password: string
}
export interface ForgotPasswordRequest {
  email: string
}

export interface RegisterRequest {
  firstName: string
  lastName: string
  email: string
  password: string
}

export interface RegisterResponse {
  userId: number
}

export interface ConfirmEmailRequest {
  hash: string
}

export interface ConfirmEmailResponse {
  message: string
}

export interface ResponseCommon<T> {
  data: T
  message?: string
  success: boolean
  statusCode?: number
}

export interface UpdateMeRequest {
  firstName?: string
  lastName?: string
  password?: string
  oldPassword?: string
}
