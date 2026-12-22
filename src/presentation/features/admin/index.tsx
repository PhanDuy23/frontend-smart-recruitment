// Trang quản trị hệ thống chính của Admin (điểm vào feature admin).
import { useState } from 'react'
import UserManagementView from './components/UserManagementView'
import CreateUserModal from './components/CreateUserModal'

export default function AdminPage() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)

  return (
    <main className="ws-page">
      <UserManagementView
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
      />

      <CreateUserModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </main>
  )
}
