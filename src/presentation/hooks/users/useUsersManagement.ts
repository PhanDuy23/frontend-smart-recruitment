import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import type {
  CreateUserRequest,
  PaginatedUsersResponse,
  UpdateUserRequest,
  UserListQuery,
  UserStatusRequest,
} from '@/domain/models/Users'
import type { ChangePasswordRequest } from '@/domain/models/Auth'
import { toast } from 'sonner'

export const USERS_QUERY_KEY = 'USERS_LIST'

/**
 * Hook truy vấn danh sách tài khoản kèm phân trang và tìm kiếm
 */
export const useUsersList = (query: UserListQuery) => {
  const page = query.page || 1
  const pageSize = query.page_size || 10
  const search = query.search?.trim().toLowerCase() || ''
  const role = query.role || ''
  const isActive = query.is_active

  return useQuery<PaginatedUsersResponse>({
    queryKey: [USERS_QUERY_KEY, page, pageSize, search, role, isActive],
    queryFn: async () => {
      const response = await HttpClient.getAxiosInstance().get<PaginatedUsersResponse>(
        Endpoints.Users.GET_ALL,
        {
          params: {
            page,
            page_size: pageSize,
            search: search || undefined,
            role: role || undefined,
            is_active: isActive !== undefined ? isActive : undefined,
          },
        },
      )
      return response.data
    },
    staleTime: 5000,
  })
}

/**
 * Hook thêm tài khoản mới
 */
export const useCreateUser = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateUserRequest) => {
      const response = await HttpClient.getAxiosInstance().post(
        Endpoints.Users.CREATE,
        payload,
      )
      return response.data
    },
    onSuccess: () => {
      toast.success('Tạo tài khoản mới thành công! Mật khẩu khởi tạo: {username}123456')
      void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] })
      void queryClient.invalidateQueries({ queryKey: [Endpoints.Users.GET_ALL] })
    },
    onError: (error: any) => {
      const msg =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        error?.message ||
        'Không thể tạo tài khoản.'
      toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    },
  })
}

/**
 * Hook cập nhật thông tin tài khoản
 */
export const useUpdateUser = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...changes }: UpdateUserRequest) => {
      const response = await HttpClient.getAxiosInstance().patch(
        `${Endpoints.Users.ROOT}/${id}`,
        changes,
      )
      return response.data
    },
    onSuccess: () => {
      toast.success('Cập nhật tài khoản thành công!')
      void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] })
      void queryClient.invalidateQueries({ queryKey: [Endpoints.Users.GET_ALL] })
    },
    onError: (error: any) => {
      const msg =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        error?.message ||
        'Lỗi khi cập nhật tài khoản.'
      toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    },
  })
}

/**
 * Hook bật / tắt trạng thái khóa tài khoản
 */
export const useToggleUserStatus = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, is_active }: UserStatusRequest) => {
      const response = await HttpClient.getAxiosInstance().patch(
        `${Endpoints.Users.ROOT}/${id}/status`,
        { is_active },
      )
      return response.data
    },
    onSuccess: (_data, variables) => {
      toast.success(
        variables.is_active
          ? 'Đã mở khóa tài khoản thành công!'
          : 'Đã khóa tài khoản thành công!',
      )
      void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] })
      void queryClient.invalidateQueries({ queryKey: [Endpoints.Users.GET_ALL] })
    },
    onError: (error: any) => {
      const msg =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        error?.message ||
        'Lỗi khi thay đổi trạng thái.'
      toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    },
  })
}

/**
 * Hook xóa tài khoản
 */
export const useDeleteUser = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await HttpClient.getAxiosInstance().delete(
        `${Endpoints.Users.ROOT}/${id}`,
      )
      return response.data
    },
    onSuccess: () => {
      toast.success('Đã xóa tài khoản thành công!')
      void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] })
      void queryClient.invalidateQueries({ queryKey: [Endpoints.Users.GET_ALL] })
    },
    onError: (error: any) => {
      const msg =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        error?.message ||
        'Không thể xóa tài khoản.'
      toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    },
  })
}

/**
 * Hook đổi mật khẩu cá nhân
 */
export const useChangePassword = () => {
  return useMutation({
    mutationFn: async (payload: ChangePasswordRequest) => {
      const body = {
        current_password: payload.current_password || payload.currentPassword,
        new_password: payload.new_password || payload.newPassword,
        confirm_password: payload.confirm_password || payload.confirmPassword,
      }
      const response = await HttpClient.getAxiosInstance().post(
        Endpoints.Auth.CHANGE_PASSWORD,
        body,
      )
      return response.data
    },
    onSuccess: () => {
      toast.success('Đổi mật khẩu thành công!')
    },
    onError: (error: any) => {
      const msg =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        error?.message ||
        'Đổi mật khẩu thất bại. Vui lòng kiểm tra lại mật khẩu hiện tại.'
      toast.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    },
  })
}
