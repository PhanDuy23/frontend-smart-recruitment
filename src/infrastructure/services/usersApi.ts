import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import type {
  CreateUserRequest,
  PaginatedUsersResponse,
  UpdateUserRequest,
} from '@/domain/models/Users'

export interface UsersListParams {
  page: number
  page_size: number
  search?: string
  role?: string
  is_active?: boolean
}

export interface InterviewerOption {
  id: string
  fullname: string
  email: string
}

interface RawRoleObject {
  name?: unknown
  value?: unknown
}

interface RawUserRecord {
  id: string
  fullname?: string | null
  email: string
  role?: string | RawRoleObject | null
}

function extractRoleLabel(role: RawUserRecord['role']): string {
  if (!role) return ''
  if (typeof role === 'string') return role.toLowerCase()
  const label = role.name ?? role.value ?? ''
  return String(label).toLowerCase()
}

export const usersApi = {
  /** Lists managed users with pagination and optional filters. */
  list: async (
    params: UsersListParams,
    signal?: AbortSignal,
  ): Promise<PaginatedUsersResponse> => {
    const response =
      await HttpClient.getAxiosInstance().get<PaginatedUsersResponse>(
        Endpoints.Users.ROOT + '/',
        { params, signal },
      )
    return response.data
  },

  /** Fallback interviewer lookup from `/api/v1/users/` when session options omit interviewers. */
  listInterviewers: async (
    signal?: AbortSignal,
  ): Promise<InterviewerOption[]> => {
    const response = await HttpClient.getAxiosInstance().get<{
      data?: RawUserRecord[] | { items?: RawUserRecord[] }
    }>('/api/v1/users/', { signal })

    const rawData = response.data?.data
    const allUsers: RawUserRecord[] = Array.isArray(rawData)
      ? rawData
      : Array.isArray(rawData?.items)
        ? rawData.items
        : []

    return allUsers
      .filter((u) => {
        const roleLabel = extractRoleLabel(u.role)
        return (
          roleLabel.includes('interviewer') || roleLabel.includes('phỏng vấn')
        )
      })
      .map((u) => ({
        id: u.id,
        fullname: u.fullname || u.email,
        email: u.email,
      }))
  },

  /** Creates a new user account. */
  create: async (payload: CreateUserRequest): Promise<unknown> => {
    const response = await HttpClient.getAxiosInstance().post(
      Endpoints.Users.ROOT + '/',
      payload,
    )
    return response.data
  },

  /** Updates user profile fields. */
  update: async (
    id: string,
    changes: Omit<UpdateUserRequest, 'id'>,
  ): Promise<unknown> => {
    const response = await HttpClient.getAxiosInstance().patch(
      `${Endpoints.Users.ROOT}/${id}`,
      changes,
    )
    return response.data
  },

  /** Toggles active/inactive account status. */
  toggleStatus: async (id: string, is_active: boolean): Promise<unknown> => {
    const response = await HttpClient.getAxiosInstance().patch(
      `${Endpoints.Users.ROOT}/${id}/status`,
      { is_active },
    )
    return response.data
  },

  /** Deletes a user account by ID. */
  remove: async (id: string): Promise<unknown> => {
    const response = await HttpClient.getAxiosInstance().delete(
      `${Endpoints.Users.ROOT}/${id}`,
    )
    return response.data
  },
}
