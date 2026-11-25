import { useEffect, useState, useMemo, type FC } from 'react'
import { Link } from '@tanstack/react-router'
import { useRepository } from '@/di/RepositoriesProvider'
import { type CVDetail } from '@/domain/models/CV'
import { type AvailabilitySchedule } from '@/domain/models/Availability'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'

function formatLocalDate(d: Date | string | null | undefined): string {
  if (!d) return ''
  const dateObj = typeof d === 'string' ? new Date(d) : d
  if (Number.isNaN(dateObj.getTime())) return ''
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const InterviewerDashboard: FC = () => {
  const { availabilityRepository } = useRepository()

  const [cvs, setCvs] = useState<CVDetail[]>([])
  const [mySchedules, setMySchedules] = useState<AvailabilitySchedule[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCv, setSelectedCv] = useState<CVDetail | null>(null)

  // Fetch data
  const fetchData = async () => {
    setLoading(true)
    try {
      const client = HttpClient.getAxiosInstance()

      // 1. Fetch schedules/slots
      const schedules = await availabilityRepository.listMine(1, 50).catch(() => [])
      setMySchedules(schedules)

      // 2. Fetch scheduled CVs directly without calling recruitment-sessions endpoint
      const cvRes = await client
        .post<{ success: boolean; data: CVDetail[] }>(
          Endpoints.CV.FILTER,
          {
            page: 1,
            page_size: 100,
            expand: 'full',
            sort: { field: 'created_at', order: 'desc' },
          },
        )
        .catch(() => null)

      const list = cvRes?.data?.data || []
      setCvs(list.filter((c) => c.interview_schedule))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  // Metrics
  const metrics = useMemo(() => {
    const todayStr = formatLocalDate(new Date())
    let todayCount = 0
    let upcomingCount = 0
    let totalSlots = 0

    for (const c of cvs) {
      const schDate = c.interview_schedule ? formatLocalDate(c.interview_schedule) : ''
      if (schDate === todayStr) todayCount++
      if (c.interview_schedule && new Date(c.interview_schedule).getTime() > Date.now()) {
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

  // Sorted upcoming interviews (top 5)
  const upcomingList = useMemo(() => {
    return [...cvs]
      .filter((c) => c.interview_schedule)
      .sort((a, b) => {
        const timeA = new Date(a.interview_schedule!).getTime()
        const timeB = new Date(b.interview_schedule!).getTime()
        return timeA - timeB
      })
      .slice(0, 5)
  }, [cvs])

  return (
    <div className="space-y-6">
      {/* ── Key Metrics Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">Hôm nay</span>
          <p className="mt-2 text-3xl font-black text-amber-700 dark:text-amber-400">
            {metrics.todayCount}
          </p>
          <p className="mt-1 text-[11px] text-stone-400">Buổi phỏng vấn trong ngày</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">Sắp tới</span>
          <p className="mt-2 text-3xl font-black text-sky-700 dark:text-sky-400">
            {metrics.upcomingCount}
          </p>
          <p className="mt-1 text-[11px] text-stone-400">Lịch hẹn đang chờ diễn ra</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">Giờ rảnh đã đăng ký</span>
          <p className="mt-2 text-3xl font-black text-emerald-700 dark:text-emerald-400">
            {metrics.totalSlots}
          </p>
          <p className="mt-1 text-[11px] text-stone-400">Khung giờ có thể nhận phỏng vấn</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-[#222E42] dark:bg-[#131926]">
          <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">Tổng buổi hẹn</span>
          <p className="mt-2 text-3xl font-black text-stone-900 dark:text-white">
            {metrics.totalScheduled}
          </p>
          <p className="mt-1 text-[11px] text-stone-400">Được phân công phỏng vấn</p>
        </div>
      </div>

      {/* ── Main Two Column Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 cols: Upcoming Interviews */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900 dark:text-white">
              Các buổi phỏng vấn sắp tới
            </h2>
            <Link
              to="/dashboard"
              search={{ section: 'interviews' }}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 cursor-pointer"
            >
              Xem tất cả →
            </Link>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center dark:border-[#222E42] dark:bg-[#131926]">
              <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
              <p className="mt-2 text-xs text-stone-500">Đang tải dữ liệu...</p>
            </div>
          ) : upcomingList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-200 bg-white p-8 text-center dark:border-[#222E42] dark:bg-[#131926]">
              <p className="text-xs text-stone-500 dark:text-slate-400">
                Hiện tại chưa có lịch phỏng vấn nào sắp diễn ra.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingList.map((cv) => {
                const dateObj = new Date(cv.interview_schedule!)
                const timeStr = dateObj.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                const dateStr = dateObj.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })

                return (
                  <div
                    key={cv.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl border border-stone-200 bg-white hover:border-emerald-500/60 transition shadow-xs dark:border-[#222E42] dark:bg-[#131926]"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300 font-bold text-xs">
                        {timeStr}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                          {cv.candidate?.full_name || 'Ứng viên'}
                        </h3>
                        <p className="text-xs text-stone-500 dark:text-slate-400">
                          {cv.title || 'Vị trí phỏng vấn'} • {dateStr}
                        </p>
                        {cv.note && (
                          <p className="mt-1 text-[11px] text-stone-600 dark:text-slate-300 truncate max-w-md">
                            📍 {cv.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedCv(cv)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-700 hover:bg-stone-100 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition cursor-pointer"
                    >
                      <span>👁</span>
                      <span>Xem hồ sơ</span>
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Right 1 col: Availability Schedules Quick Card */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
              <span>⏰</span>
              <span>Khung giờ rảnh của bạn</span>
            </h2>
            <Link
              to="/dashboard"
              search={{ section: 'availability' }}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 cursor-pointer"
            >
              + Thiết lập lịch rảnh
            </Link>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-[#222E42] dark:bg-[#131926] space-y-4">
            {mySchedules.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-xs text-stone-500 dark:text-slate-400">
                  Bạn chưa thiết lập khung giờ rảnh nào.
                </p>
                <Link
                  to="/dashboard"
                  search={{ section: 'availability' }}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 transition cursor-pointer"
                >
                  <span>+</span>
                  <span>Đăng ký khung giờ rảnh</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {mySchedules.slice(0, 3).map((sch) => {
                  const slots = sch.slots || []
                  return (
                    <div
                      key={sch.id}
                      className="p-3 rounded-xl border border-stone-100 bg-stone-50/70 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-stone-900 dark:text-white">
                          {sch.name}
                        </h4>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          {slots.length} khung giờ
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-stone-500 dark:text-slate-400 truncate">
                        {sch.description || 'Sẵn sàng nhận lịch phỏng vấn'}
                      </p>
                    </div>
                  )
                })}

                <Link
                  to="/dashboard"
                  search={{ section: 'availability' }}
                  className="block text-center text-xs font-bold text-emerald-600 hover:underline pt-2 dark:text-emerald-400"
                >
                  Quản lý toàn bộ khung giờ rảnh →
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Modals ── */}
      {selectedCv && (
        <CVDetailModal
          isOpen={true}
          cv={selectedCv}
          onClose={() => setSelectedCv(null)}
          onUpdateCv={() => fetchData()}
        />
      )}
    </div>
  )
}
