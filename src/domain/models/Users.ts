/**
 * User domain models — aligned with backend DTOs from `modules.users.presentation.dtos`
 */

export type UserGender = 'male' | 'female'
export type UserRole =
  | 'admin'
  | 'hr_manager'
  | 'hr'
  | 'hiring_manager'
  | 'technical_interviewer'
  | string

export interface User {
  id: string
  username: string
  fullname: string
  email: string
  gender: UserGender | string
  role: UserRole
  is_active: boolean
  is_verified?: boolean
  must_change_password?: boolean
  avatar_url?: string | null
  phone_number?: string | null
  created_at?: string
  updated_at?: string
}

/** Alias for backwards compatibility */
export type Users = User

export interface CreateUserRequest {
  username: string
  fullname: string
  email: string
  gender: UserGender | string
  role: UserRole
  phone_number?: string | null
  avatar_url?: string | null
}

/** Alias for backwards compatibility */
export type CreateUsersRequest = CreateUserRequest

export interface UpdateUserRequest {
  id: string
  fullname?: string
  gender?: UserGender | string
  role?: UserRole
  phone_number?: string | null
  avatar_url?: string | null
  username?: string
  email?: string
}

/** Alias for backwards compatibility */
export type UpdateUsersRequest = UpdateUserRequest

export interface UserStatusRequest {
  id: string
  is_active: boolean
}

export interface PaginationMeta {
  total: number
  page: number
  page_size: number
  skip: number
}

export interface PaginatedUsersResponse {
  success: boolean
  data: User[]
  pagination: PaginationMeta
}

export interface UserListQuery {
  page?: number
  page_size?: number
  search?: string
  role?: string
  is_active?: boolean
  sort_by?: 'created_at' | 'updated_at' | 'username' | 'fullname' | 'email'
  sort_order?: 'asc' | 'desc'
}
