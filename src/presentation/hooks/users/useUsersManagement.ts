import LoggerService from '@/infrastructure/services/LoggerServiceImpl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import type {
  CreateUserRequest,
  PaginatedUsersResponse,
  UpdateUserRequest,
  User,
  UserListQuery,
  UserStatusRequest,
} from '@/domain/models/Users'
import type { ChangePasswordRequest } from '@/domain/models/Auth'
import { toast } from 'sonner'

const LOCAL_USERS_KEY = 'SR_LOCAL_MANAGED_USERS'

const DEFAULT_MOCK_USERS: User[] = [
  {
    id: '1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d',
    username: 'admin',
    fullname: 'System Administrator',
    email: 'admin@smartrecruitment.io',
    gender: 'male',
    role: 'admin',
    is_active: true,
    is_verified: true,
    phone_number: '0901234567',
    avatar_url: null,
    created_at: '2026-10-01T08:00:00Z',
    updated_at: '2026-10-20T10:30:00Z',
  },
]

const getLocalUsers = (): User[] => {
  if (typeof window === 'undefined') return DEFAULT_MOCK_USERS
  try {
    const saved = localStorage.getItem(LOCAL_USERS_KEY)
    if (saved) return JSON.parse(saved)
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(DEFAULT_MOCK_USERS))
    return DEFAULT_MOCK_USERS
  } catch {
    return DEFAULT_MOCK_USERS
  }
}

export const USERS_QUERY_KEY = 'USERS_LIST'

function extractErrorMsg(error: any, fallback: string): string {
  return (
    error?.error?.message ||
    error?.response?.data?.detail ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  )
}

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
      try {
        const response =
          await HttpClient.getAxiosInstance().get<PaginatedUsersResponse>(
            Endpoints.Users.ROOT + '/',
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
      } catch (error: any) {
        const status = error?.error?.status ?? error?.response?.status
        if (status && status !== 404) {
          throw error
        }
        new LoggerService().warn(
          'Backend users API not reachable, using local mock data:',
          error,
        )
        let filtered = getLocalUsers()

        if (search) {
          filtered = filtered.filter(
            (u) =>
              u.fullname.toLowerCase().includes(search) ||
              u.email.toLowerCase().includes(search) ||
              u.username.toLowerCase().includes(search),
          )
        }

        if (role) {
          filtered = filtered.filter((u) => u.role === role)
        }

        if (isActive !== undefined) {
          filtered = filtered.filter((u) => u.is_active === isActive)
        }

        const total = filtered.length
        const start = (page - 1) * pageSize
        const paginatedData = filtered.slice(start, start + pageSize)

        return {
          success: true,
          data: paginatedData,
          pagination: {
            total,
            page,
            page_size: pageSize,
            skip: start,
          },
        }
      }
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
        Endpoints.Users.ROOT + '/',
        payload,
      )
      return response.data
    },
    onSuccess: () => {
      toast.success(
        'Tạo tài khoản mới thành công! Mật khẩu khởi tạo: {username}123456',
      )
      void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] })
    },
    onError: (error: any) => {
      toast.error(extractErrorMsg(error, 'Không thể tạo tài khoản.'))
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
    },
    onError: (error: any) => {
      toast.error(extractErrorMsg(error, 'Lỗi khi cập nhật tài khoản.'))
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
    },
    onError: (error: any) => {
      toast.error(extractErrorMsg(error, 'Lỗi khi thay đổi trạng thái.'))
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
    },
    onError: (error: any) => {
      toast.error(extractErrorMsg(error, 'Không thể xóa tài khoản.'))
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
      toast.error(
        extractErrorMsg(
          error,
          'Đổi mật khẩu thất bại. Vui lòng kiểm tra lại mật khẩu hiện tại.',
        ),
      )
    },
  })
}
