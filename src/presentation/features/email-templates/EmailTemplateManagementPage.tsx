// Trang quản lý mẫu email tuyển dụng (thư mời PV, offer...).
import { useState, useEffect, useCallback, useMemo, type FC } from 'react'
import { type EmailTemplate } from '@/domain/models/EmailTemplate'
import { useRepository } from '@/presentation/provider/RepositoriesProvider'
import { EmailTemplateFilterBar } from './components/EmailTemplateFilterBar'
import { EmailTemplateTable } from './components/EmailTemplateTable'
import { EmailTemplateModal } from './components/EmailTemplateModal'
import { toast } from 'sonner'
import '@/presentation/features/recruitment-sessions/sessions.css'

export const EmailTemplateManagementPage: FC = () => {
  const { emailTemplateRepository } = useRepository()

  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Pagination
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Modals & Action States
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null)
  const [isSettingDefault, setIsSettingDefault] = useState<string | null>(null)

  const fetchTemplates = useCallback(async () => {
    setLoading(true)
    try {
      const res = await emailTemplateRepository.list({
        page: 1,
        page_size: 100,
        include_inactive: true,
      })
      setTemplates(res.items || [])
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Không thể tải danh sách mẫu email.',
      )
    } finally {
      setLoading(false)
    }
  }, [emailTemplateRepository])

  useEffect(() => {
    fetchTemplates()
  }, [fetchTemplates])

  const handleSetDefault = async (template: EmailTemplate) => {
    if (template.is_default) return
    setIsSettingDefault(template.id)
    try {
      await emailTemplateRepository.setDefault(template.id)
      toast.success(`Đã đặt "${template.name}" làm mẫu email mặc định.`)
      fetchTemplates()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Không thể đặt làm mẫu mặc định.',
      )
    } finally {
      setIsSettingDefault(null)
    }
  }

  const handleToggleActive = async (template: EmailTemplate) => {
    try {
      await emailTemplateRepository.update(template.id, {
        name: template.name,
        kind: template.kind,
        subject: template.subject,
        body: template.body,
        is_active: !template.is_active,
      })
      toast.success(
        template.is_active
          ? `Đã tạm dừng sử dụng mẫu "${template.name}".`
          : `Đã kích hoạt lại mẫu "${template.name}".`,
      )
      fetchTemplates()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Không thể cập nhật trạng thái mẫu email.',
      )
    }
  }

  // Filtered by search query
  const filteredTemplates = useMemo(() => {
    if (!searchQuery.trim()) return templates
    const q = searchQuery.toLowerCase().trim()
    return templates.filter(
      (tpl) =>
        tpl.name.toLowerCase().includes(q) ||
        tpl.subject.toLowerCase().includes(q) ||
        tpl.body.toLowerCase().includes(q),
    )
  }, [templates, searchQuery])

  // Paginated slice
  const paginatedTemplates = useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredTemplates.slice(start, start + pageSize)
  }, [filteredTemplates, page, pageSize])

  return (
    <div className="rs-page">
      <EmailTemplateFilterBar
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q)
          setPage(1)
        }}
        loading={loading}
        onRefresh={fetchTemplates}
        onCreate={() => {
          setEditingTemplate(null)
          setIsModalOpen(true)
        }}
      />

      <EmailTemplateTable
        templates={paginatedTemplates}
        loading={loading}
        totalItems={filteredTemplates.length}
        page={page}
        pageSize={pageSize}
        isSettingDefault={isSettingDefault}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        onSetDefault={handleSetDefault}
        onEdit={(tpl) => {
          setEditingTemplate(tpl)
          setIsModalOpen(true)
        }}
        onToggleActive={handleToggleActive}
        onCreateFirst={() => {
          setEditingTemplate(null)
          setIsModalOpen(true)
        }}
      />

      <EmailTemplateModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingTemplate(null)
        }}
        template={editingTemplate}
        onSuccess={fetchTemplates}
      />
    </div>
  )
}

export default EmailTemplateManagementPage
