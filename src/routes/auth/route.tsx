import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/auth')({
  component: RouteComponent,
  beforeLoad: ({ context, location }) => {
    if (context.auth.isAuthenticated) {
      if (
        context.auth.user?.must_change_password &&
        location.pathname.startsWith('/auth/force-change-password')
      ) {
        return
      }
      throw redirect({
        to: '/',
        replace: true,
      })
    }
  },
})

function RouteComponent() {
  return <Outlet />
}
