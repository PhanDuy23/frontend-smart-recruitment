import { useState, useMemo } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '@/di/RepositoriesProvider'
import { type CVDetail } from '@/domain/models/CV'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import {
  CV_LIST_GC_TIME,
  CV_LIST_STALE_TIME,
  invalidateCvListCaches,
} from '@/presentation/features/cv/cvQueryCache'
import './hrm-dashboard.css'

type InterviewTab = 'upcoming' | 'today' | 'all'

function formatLocalDate(d: Date | string | null | undefined): string {
  if (!d) return ''
  const dateObj = typeof d === 'string' ? new Date(d) : d
  if (Number.isNaN(dateObj.getTime())) return ''
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function KpiGlyph({ kind }: { kind: 'today' | 'upcoming' | 'slots' | 'total' }) {
  const paths = {
    today: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2',
    upcoming: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    slots: 'M5 13l4 4L19 7',
    total: 'M7 3h7l4 4v14H5V3h2M14 3v5h5M8 12h7M8 16h7',
  }
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[kind]} />
    </svg>
  )
}

export const InterviewerDashboard = () => {
  const navigate = useNavigate()
  const { availabilityRepository } = useRepository()
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState<InterviewTab>('upcoming')
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)

  const schedulesQuery = useQuery({
    queryKey: ['my-availability-schedules'],
    queryFn: ({ signal }) => availabilityRepository.listMine(1, 50, signal),
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
  })

  const cvsQueryKey = useMemo(
    () => [Endpoints.CV.FILTER, 'interviewer-dashboard'] as const,
    [],
  )

  const cvsQuery = useQuery({
    queryKey: cvsQueryKey,
    queryFn: async ({ signal }) => {
      const client = HttpClient.getAxiosInstance()
      const cvRes = await client.post<{ success: boolean; data: CVDetail[] }>(
        Endpoints.CV.FILTER,
        {
          page: 1,
          page_size: 100,
          expand: 'basic',
          cv: {
            statuses: [
              'CV_PASSED',
              'INTERVIEW_PASSED',
              'INTERVIEW_FAILED',
              'HIRED',
            ],
          },
          sort: { field: 'created_at', order: 'desc' },
        },
        { signal },
      )
      return (cvRes.data?.data || []).filter((c) => c.interview_schedule)
    },
    staleTime: CV_LIST_STALE_TIME,
    gcTime: CV_LIST_GC_TIME,
  })

  const mySchedules = schedulesQuery.data ?? []
  const cvs = cvsQuery.data ?? []
  const loading = schedulesQuery.isLoading || cvsQuery.isLoading
  const isRefreshing = schedulesQuery.isFetching || cvsQuery.isFetching

  const refreshData = () => {
    void schedulesQuery.refetch()
    void cvsQuery.refetch()
  }

  const metrics = useMemo(() => {
    const todayStr = formatLocalDate(new Date())
    const nowMs = Date.now()
    let todayCount = 0
    let upcomingCount = 0
    let totalSlots = 0

    for (const c of cvs) {
      const schDate = c.interview_schedule
        ? formatLocalDate(c.interview_schedule)
        : ''
      if (schDate === todayStr) todayCount++
      if (
        c.interview_schedule &&
        new Date(c.interview_schedule).getTime() > nowMs
      ) {
        upcomingCount++
      }
    }

    for (const s of mySchedules) {
      totalSlots += (s.slots || []).length
    }

    return {
      todayCount,
      upcomingCount,
      totalSlots,
      totalScheduled: cvs.length,
    }
  }, [cvs, mySchedules])

  const visibleInterviews = useMemo(() => {
    const todayStr = formatLocalDate(new Date())
    const nowMs = Date.now()
    return [...cvs]
      .filter((c) => {
        if (!c.interview_schedule) return false
        if (activeTab === 'today') {
          return formatLocalDate(c.interview_schedule) === todayStr
        }
        if (activeTab === 'upcoming') {
          return new Date(c.interview_schedule).getTime() >= nowMs
        }
        return true
      })
      .sort(
        (a, b) =>
          new Date(a.interview_schedule!).getTime() -
          new Date(b.interview_schedule!).getTime(),
      )
      .slice(0, 6)
  }, [cvs, activeTab])

  const kpis = [
    {
      id: 'today' as const,
      title: 'Hôm nay',
      value: loading ? '—' : metrics.todayCount,
      note: 'Buổi phỏng vấn trong ngày',
      icon: 'today' as const,
      semantic: metrics.todayCount > 0 ? 'brand' : 'neutral',
      onClick: () => {
        void navigate({ to: '/dashboard', search: { section: 'interviews' } })
      },
    },
    {
      id: 'upcoming' as const,
      title: 'Sắp tới',
      value: loading ? '—' : metrics.upcomingCount,
      note: 'Lịch hẹn sắp tới',
      icon: 'upcoming' as const,
      semantic: 'brand',
      onClick: () => {
        void navigate({ to: '/dashboard', search: { section: 'interviews' } })
      },
    },
    {
      id: 'slots' as const,
      title: 'Giờ rảnh đã đăng ký',
      value: loading ? '—' : metrics.totalSlots,
      note: `${mySchedules.length} lịch rảnh hiệu lực`,
      icon: 'slots' as const,
      semantic: 'deep-teal',
      onClick: () => {
        void navigate({ to: '/dashboard', search: { section: 'availability' } })
      },
    },
    {
      id: 'all' as const,
      title: 'Tổng buổi hẹn',
      value: loading ? '—' : metrics.totalScheduled,
      note: 'Được phân công phỏng vấn',
      icon: 'total' as const,
      semantic: 'neutral',
      onClick: () => {
        void navigate({ to: '/dashboard', search: { section: 'interviews' } })
      },
    },
  ]

  return (
    <main className="ws-page hrmc">
      {/* Slim SaaS Top Header */}
      <header className="hrmc-topbar">
        <div className="hrmc-topbar-left">
          <nav
            className="hrmc-tabs"
            role="tablist"
            aria-label="Lọc lịch phỏng vấn"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'upcoming'}
              data-active={activeTab === 'upcoming'}
              onClick={() => setActiveTab('upcoming')}
              className="hrmc-tab"
            >
              Sắp tới ({metrics.upcomingCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'today'}
              data-active={activeTab === 'today'}
              onClick={() => setActiveTab('today')}
              className="hrmc-tab"
            >
              Hôm nay ({metrics.todayCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              data-active={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className="hrmc-tab"
            >
              Tất cả ({metrics.totalScheduled})
            </button>
          </nav>
        </div>
        <div className="hrmc-topbar-right">
          <button
            type="button"
            className="hrmc-button"
            onClick={refreshData}
            disabled={isRefreshing}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={isRefreshing ? 'hrmc-spin' : ''}
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v6h-6" />
            </svg>
            {isRefreshing ? 'Đang tải…' : 'Làm mới'}
          </button>
          <Link
            to="/dashboard"
            search={{ section: 'interviews' }}
            className="hrmc-button primary"
          >
            Lịch phỏng vấn ↗
          </Link>
        </div>
      </header>

      {/* 4 Crisp White KPI Cards */}
      <section className="hrmc-kpis" aria-label="Chỉ số hiện tại">
        {kpis.map((k) => (
          <button
            key={k.title}
            type="button"
            onClick={k.onClick}
            data-active={activeTab === k.id}
            className={`hrmc-kpi ${k.semantic}`}
          >
            <span className={`hrmc-icon ${k.semantic}`}>
              <KpiGlyph kind={k.icon} />
            </span>
            <span className="hrmc-kpi-label">{k.title}</span>
            <strong>{k.value}</strong>
            <span className="hrmc-kpi-note">{k.note}</span>
            <span className="hrmc-kpi-arrow" aria-hidden="true">
              ↗
            </span>
          </button>
        ))}
      </section>

      {/* Main 12-Col Master Grid */}
      <div className="hrmc-grid">
        <section className="hrmc-panel hrmc-eight">
          <header className="hrmc-panel-head">
            <div className="hrmc-panel-title-wrap">
              <h2>
                {activeTab === 'today'
                  ? 'Buổi phỏng vấn hôm nay'
                  : activeTab === 'all'
                    ? 'Tất cả buổi phỏng vấn'
                    : 'Các buổi phỏng vấn sắp tới'}
              </h2>
            </div>
            <Link
              to="/dashboard"
              search={{ section: 'interviews' }}
              className="hrmc-text-button"
            >
              Xem tất cả ↗
            </Link>
          </header>

          {loading ? (
            <p className="hrmc-message" role="status">
              Đang tải dữ liệu…
            </p>
          ) : visibleInterviews.length === 0 ? (
            <p className="hrmc-message">Chưa có lịch phỏng vấn phù hợp.</p>
          ) : (
            <div className="hrmc-item-list">
              {visibleInterviews.map((cv) => {
                const dateObj = new Date(cv.interview_schedule!)
                const timeStr = dateObj.toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
                const dateStr = dateObj.toLocaleDateString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                })

                return (
                  <div key={cv.id} className="hrmc-item-card">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      <span className="hrmc-time-chip">{timeStr}</span>
                      <div style={{ minWidth: 0 }}>
                        <h3 className="hrmc-item-title">
                          {cv.candidate?.full_name || 'Ứng viên'}
                        </h3>
                        <p className="hrmc-item-sub">
                          {cv.title || 'Vị trí phỏng vấn'} · {dateStr}
                        </p>
                        {cv.note && (
                          <p
                            className="hrmc-item-sub"
                            style={{
                              maxWidth: 440,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {cv.note}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCv(cv)}
                      className="hrmc-button"
                    >
                      Xem hồ sơ
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="hrmc-panel hrmc-four">
          <header className="hrmc-panel-head">
            <div className="hrmc-panel-title-wrap">
              <h2>Khung giờ rảnh của bạn</h2>
            </div>
            <Link
              to="/dashboard"
              search={{ section: 'availability' }}
              className="hrmc-text-button"
            >
              + Thiết lập lịch rảnh
            </Link>
          </header>

          {mySchedules.length === 0 ? (
            <p className="hrmc-message">Chưa có khung giờ rảnh.</p>
          ) : (
            <div className="hrmc-item-list">
              {mySchedules.slice(0, 4).map((sch) => {
                const slots = sch.slots || []
                return (
                  <div
                    key={sch.id}
                    className="hrmc-item-card hrmc-item-card-stack"
                  >
                    <div className="hrmc-item-head">
                      <h3 className="hrmc-item-title">{sch.name}</h3>
                      <span className="hrmc-badge good">
                        {slots.length} khung giờ
                      </span>
                    </div>
                    {sch.description && (
                      <p className="hrmc-item-sub">{sch.description}</p>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <footer className="hrmc-panel-footer">
            <span>{mySchedules.length} lịch đang lưu</span>
            <Link to="/dashboard" search={{ section: 'availability' }}>
              Quản lý lịch rảnh →
            </Link>
          </footer>
        </section>
      </div>

      {selectedCv && (
        <CVDetailModal
          isOpen={true}
          cv={selectedCv}
          statusStage="interview"
          readOnly={true}
          canEditEvaluation={Boolean(selectedCv.interview_schedule)}
          canChangeStatus={false}
          onClose={() => setSelectedCv(null)}
          onUpdateCv={(updated) => {
            queryClient.setQueryData<CVDetail[]>(cvsQueryKey, (prev) =>
              (prev ?? []).map((item) =>
                item.id === updated.id ? updated : item,
              ),
            )
            invalidateCvListCaches(queryClient, { skipKey: cvsQueryKey })
          }}
        />
      )}
    </main>
  )
}
