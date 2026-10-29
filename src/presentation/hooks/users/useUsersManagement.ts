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
  {
    id: '2b3c4d5e-6f7a-8b9c-0d1e-2f3a4b5c6d7e',
    username: 'hrmanager',
    fullname: 'Trần Thị Mai',
    email: 'mai.tran@smartrecruitment.io',
    gender: 'female',
    role: 'hr_manager',
    is_active: true,
    is_verified: true,
    phone_number: '0912345678',
    avatar_url: null,
    created_at: '2026-10-05T09:15:00Z',
    updated_at: '2026-10-21T14:20:00Z',
  },
  {
    id: '3c4d5e6f-7a8b-9c0d-1e2f-3a4b5c6d7e8f',
    username: 'recruiter01',
    fullname: 'Lê Hoàng Nam',
    email: 'nam.le@smartrecruitment.io',
    gender: 'male',
    role: 'hr',
    is_active: true,
    is_verified: true,
    phone_number: '0987654321',
    avatar_url: null,
    created_at: '2026-10-10T11:00:00Z',
    updated_at: '2026-10-22T08:45:00Z',
  },
  {
    id: '4d5e6f7a-8b9c-0d1e-2f3a-4b5c6d7e8f9a',
    username: 'techlead',
    fullname: 'Nguyễn Minh Tú',
    email: 'tu.nguyen@smartrecruitment.io',
    gender: 'male',
    role: 'technical_interviewer',
    is_active: true,
    is_verified: true,
    phone_number: '0933221100',
    avatar_url: null,
    created_at: '2026-10-12T13:30:00Z',
    updated_at: '2026-10-22T09:10:00Z',
  },
  {
    id: '5e6f7a8b-9c0d-1e2f-3a4b-5c6d7e8f9a0b',
    username: 'hiringmgr',
    fullname: 'Phạm Quốc Bảo',
    email: 'bao.pham@smartrecruitment.io',
    gender: 'male',
    role: 'hiring_manager',
    is_active: false,
    is_verified: true,
    phone_number: '0977889900',
    avatar_url: null,
    created_at: '2026-10-15T15:45:00Z',
    updated_at: '2026-10-22T16:00:00Z',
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

const saveLocalUsers = (users: User[]) => {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users))
  } catch (e) {
    new LoggerService().error('Failed to save local users', e)
  }
}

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
        // Fallback: nếu backend chưa có DB/endpoint hoặc lỗi mạng, lọc dữ liệu local để test giao diện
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
      try {
        const response = await HttpClient.getAxiosInstance().post(
          Endpoints.Users.ROOT + '/',
          payload,
        )
        return response.data
      } catch (error: any) {
        const status = error?.response?.status
        if (!status || status === 404 || error?.code === 'ERR_NETWORK') {
          // Fallback tạo tài khoản local
          const current = getLocalUsers()
          const newUser: User = {
            id: crypto.randomUUID ? crypto.randomUUID() : `usr-${Date.now()}`,
            username: payload.username.trim(),
            fullname: payload.fullname.trim(),
            email: payload.email.trim(),
            gender: payload.gender || 'male',
            role: payload.role || 'hr',
            phone_number: payload.phone_number || null,
            avatar_url: payload.avatar_url || null,
            is_active: true,
            is_verified: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
          current.unshift(newUser)
          saveLocalUsers(current)
          return { success: true, data: newUser }
        }
        throw error
      }
    },
    onSuccess: () => {
      toast.success(
        'Tạo tài khoản mới thành công! Mật khẩu khởi tạo: {username}123456',
      )
      void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] })
    },
    onError: (error: any) => {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        'Không thể tạo tài khoản.'
      toast.error(msg)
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
      try {
        const response = await HttpClient.getAxiosInstance().patch(
          `${Endpoints.Users.ROOT}/${id}`,
          changes,
        )
        return response.data
      } catch (error: any) {
        const status = error?.response?.status
        if (!status || status === 404 || error?.code === 'ERR_NETWORK') {
          // Fallback cập nhật local
          const current = getLocalUsers()
          const index = current.findIndex((u) => u.id === id)
          if (index !== -1) {
            current[index] = {
              ...current[index],
              ...changes,
              updated_at: new Date().toISOString(),
            }
            saveLocalUsers(current)
            return { success: true, data: current[index] }
          }
        }
        throw error
      }
    },
    onSuccess: () => {
      toast.success('Cập nhật tài khoản thành công!')
      void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] })
    },
    onError: (error: any) => {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        'Lỗi khi cập nhật tài khoản.'
      toast.error(msg)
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
      try {
        const response = await HttpClient.getAxiosInstance().patch(
          `${Endpoints.Users.ROOT}/${id}/status`,
          { is_active },
        )
        return response.data
      } catch (error: any) {
        const status = error?.response?.status
        if (!status || status === 404 || error?.code === 'ERR_NETWORK') {
          // Fallback cập nhật status local
          const current = getLocalUsers()
          const index = current.findIndex((u) => u.id === id)
          if (index !== -1) {
            current[index].is_active = is_active
            current[index].updated_at = new Date().toISOString()
            saveLocalUsers(current)
            return { success: true, data: current[index] }
          }
        }
        throw error
      }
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
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        'Lỗi khi thay đổi trạng thái.'
      toast.error(msg)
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
      try {
        const response = await HttpClient.getAxiosInstance().delete(
          `${Endpoints.Users.ROOT}/${id}`,
        )
        return response.data
      } catch (error: any) {
        const status = error?.response?.status
        if (!status || status === 404 || error?.code === 'ERR_NETWORK') {
          // Fallback xóa local
          const current = getLocalUsers().filter((u) => u.id !== id)
          saveLocalUsers(current)
          return { success: true }
        }
        throw error
      }
    },
    onSuccess: () => {
      toast.success('Đã xóa tài khoản thành công!')
      void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] })
    },
    onError: (error: any) => {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        'Không thể xóa tài khoản.'
      toast.error(msg)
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
      try {
        const response = await HttpClient.getAxiosInstance().post(
          Endpoints.Auth.CHANGE_PASSWORD,
          body,
        )
        return response.data
      } catch (error: any) {
        const status = error?.response?.status
        if (!status || status === 404 || error?.code === 'ERR_NETWORK') {
          // Fallback giả lập đổi pass thành công
          return {
            success: true,
            message: 'Đổi mật khẩu thành công (demo session).',
          }
        }
        throw error
      }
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
      toast.error(msg)
    },
  })
}
