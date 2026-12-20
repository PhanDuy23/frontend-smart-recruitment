import { CVFileViewerPanel } from './CVFileViewerPanel'

interface CVFileViewerModalProps {
  isOpen: boolean
  onClose: () => void
  fileName: string
  fileUrl: string
  fileSize?: number | string
  cvId?: string
  highlightTerms?: string[]
  zIndexClass?: string
}

export default function CVFileViewerModal({
  isOpen,
  onClose,
  zIndexClass = 'z-50',
  ...panelProps
}: CVFileViewerModalProps) {
  if (!isOpen) return null

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-slate-950/70 p-3 sm:p-6 backdrop-blur-sm animate-in fade-in duration-200`}
      onClick={onClose}
    >
      <div className="h-[92vh] w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
        <CVFileViewerPanel
          {...panelProps}
          active={isOpen}
          className="h-full"
        />
      </div>
    </div>
  )
}