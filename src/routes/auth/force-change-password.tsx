import ForceChangePasswordPage from '@/presentation/features/auth/force-change-password'
import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/auth/force-change-password')({
  beforeLoad: ({ context }) => {
    if (!context.auth.isAuthenticated) {
      throw redirect({
        to: '/auth/login',
        replace: true,
      })
    }
    if (!context.auth.user?.must_change_password) {
      throw redirect({
        to: '/dashboard',
        replace: true,
      })
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return <ForceChangePasswordPage />
}
