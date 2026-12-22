// Trang lỗi 403 — không có quyền truy cập.
import { useNavigate, useRouter } from '@tanstack/react-router'

export function ForbiddenError() {
  const navigate = useNavigate()
  const { history } = useRouter()
  return (
    <div className="h-svh">
      <div className="m-auto flex h-full w-full flex-col items-center justify-center gap-2">
        <h1 className="text-[7rem] leading-tight font-bold">403</h1>
        <span className="font-medium">Không có quyền truy cập</span>
        <p className="text-muted-foreground text-center">
          Bạn không có quyền truy cập trang này.
        </p>
        <div className="mt-6 flex gap-4">
          <button onClick={() => history.go(-1)}>Quay lại</button>
          <button onClick={() => navigate({ to: '/' })}>Về trang chủ</button>
        </div>
      </div>
    </div>
  )
}
