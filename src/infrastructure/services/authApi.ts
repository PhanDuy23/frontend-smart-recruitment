import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'

export interface ChangePasswordBody {
  current_password?: string
  new_password?: string
  confirm_password?: string
}

export const authApi = {
  /** Fetches the currently authenticated user profile. */
  getMe: async <T>(signal?: AbortSignal): Promise<T> => {
    const response = await HttpClient.getAxiosInstance().get<T>(
      Endpoints.Auth.ME,
      { signal },
    )
    return response.data
  },

  /** Changes the current user's password. */
  changePassword: async (body: ChangePasswordBody): Promise<unknown> => {
    const response = await HttpClient.getAxiosInstance().post(
      Endpoints.Auth.CHANGE_PASSWORD,
      body,
    )
    return response.data
  },
}
