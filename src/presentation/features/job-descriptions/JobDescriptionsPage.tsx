import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/presentation/provider/auth/auth-provider'
import { hmJdApi, hmJdError } from '@/infrastructure/services/hmJdApi'
import { hrManagerJdApi } from '@/infrastructure/services/hrManagerJdApi'
import type { HmJd, HmJdStatus } from '@/domain/models/HmJd'
import { DataTablePagination, SortableTh } from '@/presentation/components/table'
import { formatExperienceYears } from '@/shared/experience'
import { getRolePermissions } from '@/shared/permissions'
import { formatJdDate, jdLabels, jdValueLabels } from './constants'
import { HmJdDialog } from './components/HmJdEditorModal'
import { HrManagerJdDialog } from './components/HrManagerJdEditorModal'
import './jd.css'
import './jd-manager.css'

const HM_STATUS_OPTIONS: HmJdStatus[] = [
  'DRAFT',
  'PENDING_COMPLETION',
  'COMPLETED',
  'REQUESTED_CHANGES',
  'REJECTED',
]

const HRM_STATUS_OPTIONS: HmJdStatus[] = [
  'PENDING_COMPLETION',
  'COMPLETED',
  'REJECTED',
]

function getStatusBadgeClass(status: HmJdStatus): string {
  if (status === 'DRAFT') return 'draft'
  if (status === 'REJECTED') return 'rejected'
  if (status === 'PENDING_COMPLETION') return 'sent'
  if (status === 'COMPLETED' || status === 'APPROVED') return 'completed'
  return 'sent'
}

export default function JobDescriptionsPage() {
  const { user } = useAuth()
  const perms = getRolePermissions(user?.role)

  const isHrManager = perms.isHrManager
  const isHiringManager = perms.isHiringManager

  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<HmJdStatus | ''>(
    isHrManager ? 'PENDING_COMPLETION' : '',
  )
  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<string>('updated_at')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')

  // Active modal state
  const [hmDialog, setHmDialog] = useState<{ id?: string } | null>(null)
  const [hrmSelectedId, setHrmSelectedId] = useState<string | null>(null)

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  const queryKey = isHrManager
    ? ['hrm-jds', page, status, search]
    : ['hm-jds', page, status, search]

  const list = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      isHrManager
        ? hrManagerJdApi.list(
            { page, page_size: 20, search, status: status || undefined },
            signal,
          )
        : hmJdApi.list(
            { page, page_size: 20, search, status: status || undefined },
            signal,
          ),
    enabled: perms.canViewJds && (isHrManager || isHiringManager),
    retry: false,
  })

  const sortedItems = useMemo(() => {
    const items = [...(list.data?.items || [])]
    if (!sortField) return items

    return items.sort((a, b) => {
      const valA = (a[sortField as keyof HmJd] ?? '') as string | number
      const valB = (b[sortField as keyof HmJd] ?? '') as string | number

      if (sortField === 'updated_at' || sortField === 'created_at') {
        const timeA = valA ? new Date(valA as string).getTime() : 0
        const timeB = valB ? new Date(valB as string).getTime() : 0
        return sortDirection === 'asc' ? timeA - timeB : timeB - timeA
      }

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDirection === 'asc' ? valA - valB : valB - valA
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  }, [list.data?.items, sortField, sortDirection])

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(draftSearch.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [draftSearch])

  useEffect(() => {
    if (list.data && !list.data.items.length && page > 1) {
      setPage((p) => p - 1)
    }
  }, [list.data, page])

  if (!perms.canViewJds) {
    return (
      <main className="ws-page">
        <div className="ws-page-heading">
          <div>
            <p className="ws-eyebrow">MÔ TẢ CÔNG VIỆC</p>
            <h1>Yêu cầu tuyển dụng</h1>
          </div>
        </div>
        <div className="ws-panel ws-empty" role="alert">
          Chức năng này dành cho Hiring Manager hoặc HR Manager.
        </div>
      </main>
    )
  }

  const statusOptions = isHrManager ? HRM_STATUS_OPTIONS : HM_STATUS_OPTIONS

  const openJd = (jdId: string) => {
    if (isHrManager) {
      setHrmSelectedId(jdId)
    } else if (isHiringManager) {
      setHmDialog({ id: jdId })
    }
  }

  return (
    <main className="ws-page hm-jd-page">
      <section className="ws-panel jd-list">
        {/* Unified Toolbar */}
        <div className="ws-table-toolbar hrm-toolbar">
          <label className="ws-search">
            <svg
              className="hrm-search-icon"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              aria-label="Tìm JD"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
              placeholder="Tìm theo vị trí, kỹ năng hoặc nội dung JD..."
            />
          </label>

          <div className="hrm-toolbar-right">
            <select
              id="jd-status-filter-select"
              aria-label="Lọc trạng thái JD"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as HmJdStatus | '')
                setPage(1)
              }}
              className="hrm-filter-select"
            >
              <option value="">Tất cả trạng thái</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {jdLabels[st]}
                </option>
              ))}
            </select>

            <span className="hrm-count-badge">
              Hiển thị <strong>{list.data?.total ?? '—'}</strong> JD
            </span>

            <button
              type="button"
              className="hrm-refresh-btn"
              disabled={list.isFetching}
              onClick={() => {
                void list.refetch()
              }}
            >
              <svg
                className={list.isFetching ? 'hrm-spin' : undefined}
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="23 4 23 10 17 10" />
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </svg>
              Làm mới
            </button>

            {perms.canCreateJd && (
              <button
                type="button"
                className="ws-button"
                onClick={() => setHmDialog({})}
              >
                ＋ Tạo yêu cầu tuyển dụng
              </button>
            )}
          </div>
        </div>

        {/* Table Content */}
        {list.isLoading ? (
          <div className="jd-skeleton" aria-label="Đang tải danh sách JD">
            {[1, 2, 3].map((n) => (
              <div key={n} />
            ))}
          </div>
        ) : list.error ? (
          <div className="ws-empty" role="alert">
            <h2>Không tải được danh sách JD</h2>
            <p>{hmJdError(list.error)}</p>
            <button
              type="button"
              className="ws-button secondary"
              onClick={() => void list.refetch()}
            >
              Thử lại
            </button>
          </div>
        ) : !list.data?.items.length ? (
          <div className="ws-empty jd-empty">
            <span>▤</span>
            <h2>
              {search || status
                ? 'Không tìm thấy JD phù hợp'
                : perms.canCreateJd
                  ? 'Bắt đầu với JD đầu tiên'
                  : 'Chưa có JD phù hợp'}
            </h2>
            <p>
              {search || status
                ? 'Thử đổi từ khóa hoặc bộ lọc trạng thái để xem thêm.'
                : perms.canCreateJd
                  ? 'Phác thảo vị trí bạn cần tuyển, lưu nháp và gửi sang HR Manager để mở phiên.'
                  : 'JD sẽ xuất hiện khi Hiring Manager gửi yêu cầu tuyển dụng.'}
            </p>
            {(search || status || perms.canCreateJd) && (
              <button
                type="button"
                className="ws-button secondary"
                onClick={() => {
                  if (search || status) {
                    setDraftSearch('')
                    setSearch('')
                    setStatus('')
                    setPage(1)
                  } else if (perms.canCreateJd) {
                    setHmDialog({})
                  }
                }}
              >
                {search || status ? 'Xóa bộ lọc' : '＋ Tạo bản nháp'}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="ws-table-scroll">
              <table className="ws-table jd-table hrm-table">
                <thead>
                  <tr>
                    <SortableTh
                      field="role"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Vị trí &amp; Yêu cầu
                    </SortableTh>
                    <SortableTh>Kỹ năng chuyên môn</SortableTh>
                    <SortableTh
                      field="work_location"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Hình thức &amp; Địa điểm
                    </SortableTh>
                    <SortableTh
                      field="status"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Trạng thái
                    </SortableTh>
                    <SortableTh
                      field="updated_at"
                      currentSortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                    >
                      Cập nhật
                    </SortableTh>
                    <SortableTh align="right">Thao tác</SortableTh>
                  </tr>
                </thead>
                <tbody>
                  {sortedItems.map((jd) => {
                    const isPending = jd.status === 'PENDING_COMPLETION'
                    const statusClass = getStatusBadgeClass(jd.status)
                    const statusLabel = jdLabels[jd.status] || jd.status
                    const empLabel = jd.employment_type
                      ? jdValueLabels[jd.employment_type] || jd.employment_type
                      : null
                    const modeLabel = jd.work_mode
                      ? jdValueLabels[jd.work_mode] || jd.work_mode
                      : null

                    return (
                      <tr key={jd.id} onClick={() => openJd(jd.id)}>
                        <td>
                          <div className="hrm-role-cell">
                            <div className="hrm-role-top">
                              <button
                                type="button"
                                className="jd-title-link"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  openJd(jd.id)
                                }}
                              >
                                {jd.role}
                              </button>
                              {jd.level ? (
                                <span className="hrm-level-badge">
                                  {jd.level}
                                </span>
                              ) : (
                                <span className="hrm-level-badge muted">
                                  Chưa phân cấp
                                </span>
                              )}
                            </div>
                            <small className="hrm-exp-sub">
                              {jd.min_experience_months == null
                                ? 'Không giới hạn kinh nghiệm'
                                : jd.min_experience_months <= 0
                                  ? 'Không yêu cầu kinh nghiệm'
                                  : `Tối thiểu ${formatExperienceYears(jd.min_experience_months)} kinh nghiệm`}
                            </small>
                          </div>
                        </td>
                        <td>
                          <div className="jd-skill-tags">
                            {(jd.skills || []).slice(0, 3).map((s) => (
                              <span key={s} title={s}>
                                {s}
                              </span>
                            ))}
                            {(jd.skills || []).length > 3 && (
                              <span className="more">
                                +{(jd.skills || []).length - 3}
                              </span>
                            )}
                            {!(jd.skills || []).length && (
                              <small>Chưa thêm kỹ năng</small>
                            )}
                          </div>
                        </td>
                        <td>
                          {empLabel || modeLabel || jd.work_location ? (
                            <div className="hrm-work-info">
                              <strong>
                                {[empLabel, modeLabel]
                                  .filter(Boolean)
                                  .join(' · ') || '—'}
                              </strong>
                              <small>
                                {jd.work_location ||
                                  (jd.work_mode === 'REMOTE'
                                    ? 'Làm việc từ xa'
                                    : 'Chưa có địa điểm')}
                              </small>
                            </div>
                          ) : (
                            <span className="hrm-missing-tag">
                              Chưa có thông tin
                            </span>
                          )}
                        </td>
                        <td>
                          <span
                            className={`jd-status hrm-status-pill ${statusClass}`}
                          >
                            <span className="hrm-status-dot" />
                            {statusLabel}
                          </span>
                        </td>
                        <td className="hrm-date-cell">
                          {formatJdDate(jd.updated_at)}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className={`hrm-row-action ${
                              isHrManager && isPending
                                ? 'primary'
                                : !isHrManager
                                  ? 'primary'
                                  : 'secondary'
                            }`}
                            onClick={(e) => {
                              e.stopPropagation()
                              openJd(jd.id)
                            }}
                          >
                            {isHrManager
                              ? isPending
                                ? 'Bổ sung thông tin ↗'
                                : 'Xem chi tiết ↗'
                              : 'Chi tiết ↗'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <DataTablePagination
              page={page}
              pageSize={20}
              total={list.data.total}
              onPageChange={setPage}
              label="JD"
            />
          </>
        )}
      </section>

      {isHrManager && (
        <p className="ws-demo-note">
          Sau khi điền đủ các thông tin bắt buộc (*), bạn có thể lưu để tự hoàn
          thiện JD, phân công HR phụ trách và đăng phiên tuyển dụng trực tiếp.
        </p>
      )}

      {/* Role-specific Editor Modals */}
      {hmDialog && perms.isHiringManager && (
        <HmJdDialog
          key={hmDialog.id || 'new'}
          id={hmDialog.id}
          onClose={() => setHmDialog(null)}
          onSaved={(jd) => setHmDialog({ id: jd.id })}
        />
      )}

      {hrmSelectedId && perms.isHrManager && (
        <HrManagerJdDialog
          id={hrmSelectedId}
          onClose={() => setHrmSelectedId(null)}
        />
      )}
    </main>
  )
}
