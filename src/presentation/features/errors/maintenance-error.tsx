// Trang lỗi 503 — hệ thống đang bảo trì.
export function MaintenanceError() {
  return (
    <div className="h-svh">
      <div className="m-auto flex h-full w-full flex-col items-center justify-center gap-2">
        <h1 className="text-[7rem] leading-tight font-bold">503</h1>
        <span className="font-medium">Hệ thống đang bảo trì</span>
        <p className="text-muted-foreground text-center">
          Hệ thống tạm thời gián đoạn để bảo trì. Vui lòng quay lại sau.
        </p>
      </div>
    </div>
  )
}
