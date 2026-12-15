import { useEffect, useRef, type ReactNode } from 'react'

export function OperationsDrawer({
  title,
  subtitle,
  open = true,
  close,
  children,
}: {
  title: string
  subtitle?: string
  open?: boolean
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog?.open) dialog?.showModal()
    if (!open && dialog?.open) dialog.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="ro-drawer"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          e.clientX < e.currentTarget.getBoundingClientRect().left
        ) {
          close()
        }
      }}
    >
      <header>
        <div>
          <small>ĐIỀU PHỐI TUYỂN DỤNG</small>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button aria-label="Đóng" onClick={close}>
          ✕
        </button>
      </header>
      <div className="ro-drawer-content">{children}</div>
    </dialog>
  )
}
