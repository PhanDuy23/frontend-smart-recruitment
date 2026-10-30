import { useState } from 'react'
import UserManagementView from './components/UserManagementView'
import CreateUserModal from './components/CreateUserModal'

export default function AdminPage() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)

  return (
    <main className="ws-page">
      <div className="ws-page-heading">
        <div>
          <p className="ws-eyebrow">ADMIN / USER MANAGEMENT</p>
          <h1>Quản trị người dùng & Phân quyền</h1>
          <p>
            Quản lý danh sách nhân sự nội bộ, phân quyền vai trò và kiểm soát
            trạng thái hoạt động tài khoản.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="ws-button"
        >
          ＋ Tạo tài khoản
        </button>
      </div>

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
