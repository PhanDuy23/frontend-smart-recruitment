import UserManagementView from './components/UserManagementView'

export default function AdminPage() {
  return (
    <div className="w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 font-sans space-y-6">
      <UserManagementView />
    </div>
  )
}
