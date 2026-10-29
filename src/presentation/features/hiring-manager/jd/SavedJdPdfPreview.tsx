import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { downloadJdPdf } from '@/infrastructure/services/jdPdfApi'
import { hmJdError } from '@/infrastructure/services/hmJdApi'
import type { HmJd } from '@/domain/models/HmJd'
export default function SavedJdPdfPreview({ jd }: { jd: HmJd }) {
  const { user } = useAuth()
  const role = user?.role?.name?.toLowerCase()
  const supported = role === 'hr_manager' || role === 'hiring_manager'
  const query = useQuery({
    queryKey: ['jd-pdf', role, jd.id, jd.updated_at],
    queryFn: () =>
      downloadJdPdf(jd.id, role as 'hr_manager' | 'hiring_manager'),
    enabled: supported,
    staleTime: Infinity,
    retry: false,
  })
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!query.data) return
    const next = URL.createObjectURL(query.data)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [query.data])
  if (!supported) return <p>Không có quyền xem bản PDF này.</p>
  if (query.error)
    return (
      <div className="jd-error" role="alert">
        <p>{hmJdError(query.error)}</p>
        <button
          type="button"
          className="ws-button secondary"
          onClick={() => void query.refetch()}
        >
          Thử lại
        </button>
      </div>
    )
  return (
    <div className="jd-saved-pdf">
      <p className="jd-doc-note">
        Bản xem trước sử dụng cùng file PDF với nút Xuất PDF.
      </p>
      {!url ? (
        <p role="status">Đang tạo bản PDF...</p>
      ) : (
        <iframe
          title="Bản JD PDF hoàn thiện"
          src={`${url}#toolbar=0&navpanes=0&view=FitH`}
          className="jd-pdf-preview"
        />
      )}
    </div>
  )
}
