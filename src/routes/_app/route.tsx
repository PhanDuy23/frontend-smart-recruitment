import { createFileRoute, Outlet, redirect, useLocation } from '@tanstack/react-router'
import { getMeQueryOptions } from '@/presentation/hooks/auth/useMe'
import Header from '@/presentation/components/Header'
import { CvUploadQueueProvider } from '@/presentation/provider/cv-upload/CvUploadQueueContext'
import CVUploadFloatingTracker from '@/presentation/components/CVUploadFloatingTracker'

export const Route = createFileRoute('/_app')({
  component: RouteComponent,
  beforeLoad: async ({ context, location }) => {
    // Không cần xét phân quyền hay bắt đăng nhập cho màn JD và Dashboard để test trực tiếp qua URL
    if (
      location.pathname.startsWith('/job-descriptions') ||
      location.pathname.startsWith('/dashboard')
    ) {
      return
    }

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
      const meData = await context.queryClient.ensureQueryData(getMeQueryOptions())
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
  const isFullLayoutRoute = location.pathname.startsWith('/cv-hub')

  return (
    <CvUploadQueueProvider>
      <div className="min-h-screen bg-[#FBF9F7] text-stone-900 font-sans">
        {!isFullLayoutRoute && <Header />}
        <Outlet />
        <CVUploadFloatingTracker />
      </div>
    </CvUploadQueueProvider>
  )
}

