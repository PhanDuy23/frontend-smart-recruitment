import { createFileRoute, Outlet, useLocation } from '@tanstack/react-router'
import Header from '@/presentation/components/Header'
import { CvUploadQueueProvider } from '@/presentation/provider/cv-upload/CvUploadQueueContext'
import CVUploadFloatingTracker from '@/presentation/components/CVUploadFloatingTracker'

export const Route = createFileRoute('/_app')({
  component: RouteComponent,
  beforeLoad: async () => {
    // Tạm thời tắt authenticate để test trực tiếp UI
    return
  },
})

function RouteComponent() {
  const location = useLocation()
  const isFullLayoutRoute = location.pathname.startsWith('/cv-hub')

  return (
    <CvUploadQueueProvider>
      <div className="min-h-screen bg-slate-50">
        {!isFullLayoutRoute && <Header />}
        <Outlet />
        <CVUploadFloatingTracker />
      </div>
    </CvUploadQueueProvider>
  )
}

