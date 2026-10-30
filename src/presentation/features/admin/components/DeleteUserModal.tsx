import { useState, useEffect } from 'react'
import { useDeleteUser } from '@/presentation/hooks/users/useUsersManagement'
import type { User } from '@/domain/models/Users'

interface DeleteUserModalProps {
  user: User | null
  isOpen: boolean
  onClose: () => void
}

export default function DeleteUserModal({
  user,
  isOpen,
  onClose,
}: DeleteUserModalProps) {
  const { mutateAsync: deleteUser, isPending } = useDeleteUser()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    setErrorMsg(null)
  }, [user, isOpen])

  if (!isOpen || !user) return null

  const handleDelete = async () => {
    setErrorMsg(null)
    try {
      await deleteUser(user.id)
      onClose()
    } catch (err: any) {
      setErrorMsg(
        err?.error?.message ||
          err?.response?.data?.detail ||
          err?.message ||
          'Không thể xóa tài khoản này.',
      )
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-2xl border border-stone-200/90 bg-white p-6 shadow-2xl font-sans">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 border border-rose-200/60">
            <svg
              className="w-6 h-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-bold text-stone-900">
              Xác nhận xóa tài khoản
            </h3>
            <p className="text-xs text-stone-500">
              Hành động này không thể hoàn tác
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="mt-4 rounded-xl border border-stone-200/80 bg-stone-50/80 p-4">
          <p className="text-sm text-stone-600">
            Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản:
          </p>
          <div className="mt-2.5 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 font-bold text-stone-800 border border-stone-200 text-sm">
              {user.fullname
                ? user.fullname.charAt(0).toUpperCase()
                : user.username.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-stone-900 text-sm">
                {user.fullname || user.username}
              </p>
              <p className="text-xs text-stone-500 font-mono">
                @{user.username} &bull; {user.email}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-stone-200/80">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 shadow-xs transition"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 active:scale-[0.98] disabled:opacity-50 transition"
          >
            {isPending ? (
              <>
                <svg
                  className="h-4 w-4 animate-spin text-white"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <span>Đang xóa...</span>
              </>
            ) : (
              'Xóa tài khoản'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
