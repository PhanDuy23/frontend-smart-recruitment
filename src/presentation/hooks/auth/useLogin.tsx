import { useState } from 'react'
import { useRepository } from '@/di/RepositoriesProvider'
import type { ResponseCommon } from '@/application/dto/response/ResponseCommon'
import { getFormattedErrorMessage } from '@/application/dto/response/ErrorResponse'
import {
  type LoginRequest,
  type LoginResponse,
  type User,
} from '@/domain/models/Auth'
import { persistAuthTokens } from '@/shared/auth-storage'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'
import { toast } from 'sonner'

export const normalizeUser = (rawUser: any): User => {
  if (!rawUser) {
    return {
      id: 0,
      email: '',
      firstName: '',
      lastName: '',
      role: { id: Roles.USER, name: 'user' },
    }
  }

  const roleName =
    typeof rawUser.role === 'string'
      ? rawUser.role.toLowerCase()
      : rawUser.role?.name?.toLowerCase() || 'user'
  const roleId = roleName === 'admin' ? Roles.ADMIN : Roles.USER

  const fullname =
    rawUser.fullname ||
    [rawUser.firstName, rawUser.lastName].filter(Boolean).join(' ') ||
    rawUser.username ||
    ''

  const [first, ...rest] = fullname.split(' ')
  const firstName =
    rawUser.firstName ||
    first ||
    rawUser.username ||
    (rawUser.email ? rawUser.email.split('@')[0] : 'User')
  const lastName = rawUser.lastName || rest.join(' ') || ''

  return {
    ...rawUser,
    id: rawUser.id,
    email: rawUser.email,
    username: rawUser.username,
    fullname,
    firstName,
    lastName,
    must_change_password:
      rawUser.must_change_password !== undefined
        ? Boolean(rawUser.must_change_password)
        : false,
    role: {
      id: roleId,
      name: roleName,
    },
  }
}

export const useLogin = () => {
  const auth = useAuth()
  const { authRepository } = useRepository()
  const { mutateAsync: loginMutation, ...rest } = authRepository.login()
  const [loginError, setLoginError] = useState<string | null>(null)

  return {
    loginError,
    clearLoginError: () => setLoginError(null),
    login: async (credentials: LoginRequest): Promise<LoginResponse | null> => {
      setLoginError(null)
      const normalizedCredentials = {
        email: credentials.email.trim(),
        password: credentials.password,
      }

      try {
        const response = (await loginMutation(
          normalizedCredentials,
        )) as ResponseCommon<any>

        const rawResult = response.data
        const token = rawResult.access_token || rawResult.token
        const normalizedUser = normalizeUser(rawResult.user)

        const result: LoginResponse = {
          ...rawResult,
          token,
          access_token: token,
          user: normalizedUser,
        }

        persistAuthTokens(result, normalizedUser)
        auth.setAuthenticated(normalizedUser)
        toast.success('Đăng nhập thành công!')
        return result
      } catch (error: any) {
        const status = error?.error?.status ?? error?.response?.status
        let msg = getFormattedErrorMessage(
          error,
          'Không thể đăng nhập. Vui lòng thử lại.',
        )
        if (
          status === 401 ||
          msg.toLowerCase().includes('invalid email or password')
        ) {
          msg =
            'Email hoặc mật khẩu không chính xác, hoặc tài khoản đã bị khóa.'
        } else if (status === 422) {
          msg =
            'Thông tin đăng nhập không hợp lệ. Vui lòng kiểm tra lại định dạng email và mật khẩu.'
        }
        setLoginError(msg)
        toast.error(msg)
        return null
      }
    },
    ...rest,
  }
}
