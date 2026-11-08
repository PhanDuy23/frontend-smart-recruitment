import {
  createFileRoute,
  isRedirect,
  Outlet,
  redirect,
} from '@tanstack/react-router'
import { getMeQueryOptions } from '@/presentation/hooks/auth/useMe'
import { CvUploadQueueProvider } from '@/presentation/provider/cv-upload/CvUploadQueueContext'
import CVUploadFloatingTracker from '@/presentation/components/CVUploadFloatingTracker'
import WorkspaceLayout from '@/presentation/features/workspace/WorkspaceLayout'
import {
  handleSessionExpired,
  isSessionExpiringActive,
} from '@/shared/helpers'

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
      if (isRedirect(error)) {
        throw error
      }
      const status =
        error?.error?.status ?? error?.response?.status ?? error?.status
      // Chỉ redirect ra login khi bị 401 Unauthorized từ backend auth hoặc không có user
      if (status === 401 || !context.auth.user) {
        context.auth.clearAuth()
        handleSessionExpired(context.queryClient)
        if (isSessionExpiringActive()) {
          return
        }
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
  return (
    <CvUploadQueueProvider>
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200">
        <WorkspaceLayout>
          <Outlet />
        </WorkspaceLayout>
        <CVUploadFloatingTracker />
      </div>
    </CvUploadQueueProvider>
  )
}
