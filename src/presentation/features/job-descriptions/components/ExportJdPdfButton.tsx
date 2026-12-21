// Nút xuất và tải file PDF của mô tả công việc (JD).
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { downloadJdPdf } from '@/infrastructure/services/jdPdfApi'
import { hmJdError } from '@/infrastructure/services/hmJdApi'
import type { JD } from '@/domain/models/JD'
export default function ExportJdPdfButton({ jd }: { jd?: JD }) {
  const { user } = useAuth()
  const cache = useQueryClient()
  const role = user?.role?.name?.toLowerCase()
  const exportPdf = useMutation({
    mutationFn: () =>
      cache.fetchQuery({
        queryKey: ['jd-pdf', role, jd!.id, jd!.updated_at],
        queryFn: () =>
          downloadJdPdf(jd!.id, role as 'hiring_manager' | 'hr_manager'),
        staleTime: Infinity,
      }),
    retry: false,
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      const name =
        jd!.role
          .replace(/[<>:"/\\|?*]/g, '-')
          .split('')
          .map((character) => (character.charCodeAt(0) < 32 ? '-' : character))
          .join('')
          .trim()
          .slice(0, 100) || 'Tuyen-dung'
      link.download = `JD-${name}.pdf`
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
    onError: (err: unknown) => {
      toast.error(hmJdError(err))
    },
  })
  if (
    (jd?.status !== 'COMPLETED' && jd?.status !== 'APPROVED') ||
    !['hiring_manager', 'hr_manager'].includes(role || '')
  )
    return null
  return (
    <div className="jd-export-group">
      <button
        type="button"
        className="ws-button"
        disabled={exportPdf.isPending}
        onClick={() => exportPdf.mutate()}
      >
        {exportPdf.isPending ? 'Đang tạo PDF...' : '↓ Xuất PDF'}
      </button>
    </div>
  )
}
