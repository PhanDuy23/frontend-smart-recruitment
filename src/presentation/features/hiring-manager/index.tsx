import { useAuth } from '@/presentation/provider/auth/auth-provider'
import HmJdPage from './jd/HmJdPage'
import HrManagerJdPage from '@/presentation/features/hr-manager/jd/HrManagerJdPage'
export default function JdWorkspacePage() {
  const { user } = useAuth()
  return user?.role?.name?.toLowerCase() === 'hr_manager' ? (
    <HrManagerJdPage />
  ) : (
    <HmJdPage />
  )
}
export { default as JdManagementView } from './components/JdManagementView'
export { default as CreateJdModal } from './components/CreateJdModal'
export { default as JdDetailModal } from './components/JdDetailModal'
