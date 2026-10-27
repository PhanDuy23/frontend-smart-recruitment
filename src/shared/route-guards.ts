import type { AuthContext } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'
import { redirect } from '@tanstack/react-router'

export const hasRequiredRole = (
  role: any,
  allowedRoles: Roles[],
) => {
  if (!role) return false
  if (typeof role === 'string') {
    const roleId = role.toLowerCase() === 'admin' ? Roles.ADMIN : Roles.USER
    return allowedRoles.includes(roleId)
  }
  const roleId = role.id ?? role
  return allowedRoles.includes(roleId)
}

export const requireRoles = ({
  auth,
  allowedRoles,
}: {
  auth: AuthContext
  allowedRoles: Roles[]
}) => {
  const role = auth.user?.role

  if (!hasRequiredRole(role, allowedRoles)) {
    throw redirect({
      to: '/403',
      replace: true,
    })
  }
}
