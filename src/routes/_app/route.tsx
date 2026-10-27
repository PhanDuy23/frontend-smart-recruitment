import {
  createFileRoute,
  Outlet,
  redirect,
  useLocation,
} from '@tanstack/react-router'
import { getMeQueryOptions } from '@/presentation/hooks/auth/useMe'
import Header from '@/presentation/components/Header'
import { CvUploadQueueProvider } from '@/presentation/provider/cv-upload/CvUploadQueueContext'
import CVUploadFloatingTracker from '@/presentation/components/CVUploadFloatingTracker'
import WorkspaceLayout from '@/presentation/features/workspace/WorkspaceLayout'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { Roles } from '@/shared/enums/Roles'

export const Route = createFileRoute('/_app')({
  component: RouteComponent,
  beforeLoad: async ({ context, location }) => {
    if (!context.auth.isAuthenticated) {
      throw redirect({
        to: '/auth/login',
        search: {
          redirectTo: location.href,
        },
        replace: true,
      })
    }

    if (context.auth.user?.must_change_password) {
      throw redirect({
        to: '/auth/force-change-password',
        replace: true,
      })
    }

    try {
      const meData =
        await context.queryClient.ensureQueryData(getMeQueryOptions())
      const rawUser = (meData as any)?.data ?? (meData as any)?.result ?? null
      if (rawUser?.must_change_password) {
        throw redirect({
          to: '/auth/force-change-password',
          replace: true,
        })
      }
    } catch (error: any) {
      if (error?.to === '/auth/force-change-password') {
        throw error
      }
      const status = error?.response?.status
      // Chỉ redirect ra login khi bị 401 Unauthorized từ backend auth hoặc không có user
      if (status === 401 || !context.auth.user) {
        context.auth.clearAuth()
        throw redirect({
          to: '/auth/login',
          search: {
            redirectTo: location.href,
          },
          replace: true,
        })
      }
    }
  },
})

function RouteComponent() {
  const location = useLocation()
  const { user } = useAuth()
  const isAdmin =
    user?.role?.id === Roles.ADMIN ||
    user?.role?.name?.toLowerCase() === 'admin'
  const useWorkspace = !isAdmin && !location.pathname.startsWith('/admin')

  return (
    <CvUploadQueueProvider>
      <div className="min-h-screen bg-[#FBF9F7] text-stone-900 font-sans">
        {useWorkspace ? (
          <WorkspaceLayout>
            <Outlet />
          </WorkspaceLayout>
        ) : (
          <>
            {!location.pathname.startsWith('/cv-hub') && <Header />}
            <Outlet />
          </>
        )}
        <CVUploadFloatingTracker />
      </div>
    </CvUploadQueueProvider>
  )
}
