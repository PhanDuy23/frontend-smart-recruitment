// Tab lưới lịch tuần chọn khung giờ và người phỏng vấn khi đặt lịch.
import type { FC } from 'react'
import { type CVDetail } from '@/domain/models/CV'
import {
  DAY_LABELS,
  INTERVIEW_HOURS as HOURS,
  formatDateToIso,
} from '../../utils/calendarUtils'

export interface WeeklyInterviewerSummary {
  id: string
  name: string
  email?: string
  slotCount: number
}

export interface BookedSlotInfo {
  candidateName: string
  sessionName: string
}

export interface WeeklyScheduleGridTabProps {
  cv: CVDetail
  weekDays: Date[]
  todayIso: string
  selectedDate: string
  selectedHour: string
  selectedInterviewerId: string
  selectedInterviewer: WeeklyInterviewerSummary | null
  interviewersList: WeeklyInterviewerSummary[]
  loadingInterviewers: boolean
  interviewersError: string | null
  loadingSchedules: boolean
  availSlotsSet: Set<string>
  bookedSlotsMap: Map<string, BookedSlotInfo>
  currentCandidateScheduleIso: string | null
  currentCandidateScheduleHour: string | null
  hasAvailInVisibleWeek: boolean
  earliestAvailDate: string | null
  interviewMode: 'ONLINE' | 'OFFLINE'
  interviewLocation: string
  isSubmitting: boolean
  isSendingEmail?: boolean
  canSendInvitationEmail?: boolean
  sendEmailImmediately?: boolean
  isSelectedSlotValid: boolean
  defaultOnlineLocation: string
  defaultOfflineLocation: string
  onSelectSlot: (dayIso: string, hour: string) => void
  onChangeInterviewerId: (id: string) => void
  onJumpToDate: (date: Date) => void
  onChangeInterviewMode: (mode: 'ONLINE' | 'OFFLINE') => void
  onChangeInterviewLocation: (location: string) => void
  onChangeSendEmailImmediately?: (checked: boolean) => void
  onConfirmBooking: () => void
  onCancelBooking: () => void
}

export const WeeklyScheduleGridTab: FC<WeeklyScheduleGridTabProps> = ({
  cv,
  weekDays,
  todayIso,
  selectedDate,
  selectedHour,
  selectedInterviewerId,
  selectedInterviewer,
  interviewersList,
  loadingInterviewers,
  interviewersError,
  loadingSchedules,
  availSlotsSet,
  bookedSlotsMap,
  currentCandidateScheduleIso,
  currentCandidateScheduleHour,
  hasAvailInVisibleWeek,
  earliestAvailDate,
  interviewMode,
  interviewLocation,
  isSubmitting,
  isSendingEmail = false,
  canSendInvitationEmail = false,
  sendEmailImmediately = false,
  isSelectedSlotValid,
  defaultOnlineLocation,
  defaultOfflineLocation,
  onSelectSlot,
  onChangeInterviewerId,
  onJumpToDate,
  onChangeInterviewMode,
  onChangeInterviewLocation,
  onChangeSendEmailImmediately,
  onConfirmBooking,
  onCancelBooking,
}) => {
  return (
    <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
      {/* 1. 7-Day Calendar Grid (matching media_1794672410382_4f3aba7d.png) */}
      <div className="flex-1 overflow-auto border-r border-stone-200 dark:border-slate-800 p-4">
        {/* Legend / Guidance badges */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
              <span className="h-3 w-3 rounded border border-emerald-500 bg-emerald-500/20" />
              {selectedInterviewer
                ? `Khả dụng: ${selectedInterviewer.name}`
                : 'Khả dụng (chưa chọn PV viên)'}
            </span>
            <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
              <span className="h-3 w-3 rounded border border-indigo-400 bg-indigo-500/20" />
              Đã có lịch PV khác
            </span>
            <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
              <span className="h-3 w-3 rounded border border-amber-500 bg-amber-500/30" />
              Lịch hiện tại của ứng viên
            </span>
            <span className="flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300">
              <span className="h-3 w-3 rounded ring-2 ring-emerald-600 bg-emerald-500/40" />
              Đang chọn
            </span>
          </div>

          {loadingSchedules && (
            <span className="text-[11px] text-emerald-600 animate-pulse font-medium">
              Đang tải danh sách lịch phỏng vấn...
            </span>
          )}
        </div>

        {/* The 7-Day Table */}
        <div className="min-w-[760px] overflow-hidden rounded-2xl border border-stone-300 bg-white shadow-sm dark:border-slate-700 dark:bg-[#0f172a]">
          <table className="w-full border-collapse text-xs table-fixed">
            <thead>
              <tr className="border-b border-stone-300 bg-stone-100/90 dark:border-slate-700 dark:bg-slate-800">
                {/* 7 Days Columns */}
                {weekDays.map((dayDate, i) => {
                  const dayIso = formatDateToIso(dayDate)
                  const isToday = dayIso === todayIso
                  const isColSelected = dayIso === selectedDate
                  const dateShort = `${String(dayDate.getDate()).padStart(2, '0')}/${String(dayDate.getMonth() + 1).padStart(2, '0')}`

                  return (
                    <th
                      key={dayIso}
                      className={`py-3 px-2 text-center border-r border-stone-200 dark:border-slate-700 transition ${
                        isColSelected
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/40'
                          : ''
                      }`}
                    >
                      <p className="text-[11px] font-bold text-stone-900 dark:text-white uppercase tracking-wider">
                        {DAY_LABELS[i]}
                      </p>
                      <div className="mt-0.5 flex items-center justify-center gap-1">
                        <span
                          className={`text-sm font-bold ${
                            isToday
                              ? 'rounded-full bg-emerald-600 px-2 py-0.5 text-white'
                              : 'text-stone-900 dark:text-white'
                          }`}
                        >
                          {dateShort}
                        </span>
                      </div>
                    </th>
                  )
                })}

                {/* Right-hand teal column header (GIỜ) */}
                <th className="w-16 py-3 px-1 text-center bg-[#0F766E] text-white font-bold tracking-wider text-[11px]">
                  GIỜ
                </th>
              </tr>
            </thead>

            <tbody>
              {HOURS.map((hour) => {
                return (
                  <tr
                    key={hour}
                    className="border-b border-stone-200 dark:border-slate-800/80 hover:bg-stone-50/40 dark:hover:bg-slate-800/20"
                  >
                    {/* 7 Days cells for this hour */}
                    {weekDays.map((dayDate) => {
                      const dayIso = formatDateToIso(dayDate)
                      const slotKey = `${dayIso}_${hour}`
                      const isAvailable = availSlotsSet.has(slotKey)
                      const canSelectSlot = Boolean(
                        selectedInterviewerId && isAvailable,
                      )
                      const bookedCandidate = bookedSlotsMap.get(slotKey)
                      const isCurrentCandidate =
                        dayIso === currentCandidateScheduleIso &&
                        hour === currentCandidateScheduleHour
                      const isSelected =
                        dayIso === selectedDate && hour === selectedHour

                      return (
                        <td
                          key={slotKey}
                          aria-disabled={!canSelectSlot}
                          title={
                            !selectedInterviewerId
                              ? 'Vui lòng chọn người phỏng vấn trước'
                              : !canSelectSlot
                                ? 'Ngoài lịch rảnh của người phỏng vấn'
                                : `Chọn khung giờ ${hour} ngày ${dayIso}`
                          }
                          onClick={() => {
                            if (!canSelectSlot) return
                            onSelectSlot(dayIso, hour)
                          }}
                          className={`relative h-12 border-r border-stone-200 p-1 transition select-none dark:border-slate-800 ${
                            isSelected
                              ? 'bg-emerald-500/25 ring-2 ring-inset ring-emerald-600 font-bold cursor-pointer dark:bg-emerald-900/50'
                              : isCurrentCandidate
                                ? `bg-amber-100/90 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 ${canSelectSlot ? 'cursor-pointer hover:bg-amber-200/80' : 'cursor-not-allowed'}`
                                : bookedCandidate
                                  ? `bg-indigo-50/80 dark:bg-indigo-950/40 ${canSelectSlot ? 'cursor-pointer hover:bg-indigo-100/80' : 'cursor-not-allowed'}`
                                  : canSelectSlot
                                    ? 'bg-emerald-500/10 hover:bg-emerald-500/20 cursor-pointer dark:bg-emerald-950/30'
                                    : 'bg-stone-100/60 cursor-not-allowed opacity-60 dark:bg-slate-900/50'
                          }`}
                        >
                          {/* Cell Content / Badges */}
                          {isSelected ? (
                            <div className="flex h-full w-full flex-col items-center justify-center rounded-md bg-emerald-600 text-[10px] font-bold text-white shadow-xs">
                              <span>✓ Chọn</span>
                              <span>{hour}</span>
                            </div>
                          ) : isCurrentCandidate ? (
                            <div className="flex h-full w-full flex-col justify-center rounded-md border border-amber-400 bg-amber-200/60 px-1 text-[10px] font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-900/60 dark:text-amber-200">
                              <span className="truncate">★ Lịch hẹn</span>
                              <span className="text-[9px] opacity-80">
                                của ứng viên
                              </span>
                            </div>
                          ) : bookedCandidate ? (
                            <div
                              className="flex h-full w-full flex-col justify-center rounded-md border border-indigo-200 bg-indigo-100/70 px-1.5 text-[10px] font-medium text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                              title={
                                bookedCandidate.sessionName
                                  ? `${bookedCandidate.candidateName} — ${bookedCandidate.sessionName}`
                                  : bookedCandidate.candidateName
                              }
                            >
                              <span className="truncate font-semibold">
                                {bookedCandidate.candidateName}
                              </span>
                              {bookedCandidate.sessionName ? (
                                <span className="truncate text-[9px] opacity-80">
                                  {bookedCandidate.sessionName}
                                </span>
                              ) : null}
                            </div>
                          ) : isAvailable ? (
                            <div className="flex h-full w-full items-center justify-center rounded-md border border-dashed border-emerald-400 bg-emerald-100/40 text-[10px] font-semibold text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                              <span>Khả dụng</span>
                            </div>
                          ) : (
                            <div className="h-full w-full" />
                          )}
                        </td>
                      )
                    })}

                    {/* Right-hand Teal Hour Column */}
                    <td className="w-16 bg-[#0D9488] text-white text-center font-bold text-xs py-2 tracking-wide select-none border-b border-white/15">
                      {hour}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Booking Details & API Form Panel (Right Side) */}
      <div className="w-full lg:w-96 shrink-0 bg-stone-50 p-6 overflow-y-auto border-t lg:border-t-0 border-stone-200 dark:border-slate-800 dark:bg-[#0f172a]">
        <div className="space-y-5">
          {/* Candidate Card Summary */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-700 dark:bg-slate-800/80">
            <p className="text-[11px] font-bold text-stone-400 dark:text-slate-400 uppercase tracking-wide">
              HỒ SƠ ỨNG VIÊN
            </p>
            <h3 className="mt-1 text-base font-bold text-stone-900 dark:text-white">
              {cv.candidate?.full_name || 'Ứng viên'}
            </h3>
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {cv.title || 'Vị trí ứng tuyển'}
            </p>
            <div className="mt-2 space-y-1 text-xs text-stone-600 dark:text-slate-300">
              {cv.candidate?.email && (
                <p className="truncate">✉ {cv.candidate.email}</p>
              )}
              {cv.candidate?.phone_number && (
                <p>📞 {cv.candidate.phone_number}</p>
              )}
            </div>
          </div>

          {/* Interviewer Assignment Section */}
          <div>
            <select
              aria-label="Chọn người phỏng vấn"
              value={selectedInterviewerId}
              onChange={(e) => onChangeInterviewerId(e.target.value)}
              disabled={loadingInterviewers && interviewersList.length === 0}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 focus:border-emerald-600 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">
                {loadingInterviewers && interviewersList.length === 0
                  ? '-- Đang tải người phỏng vấn... --'
                  : '-- Chọn Người phỏng vấn --'}
              </option>
              {interviewersList.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name}
                  {it.email ? ` (${it.email})` : ''}
                  {it.slotCount > 0 ? ` — ${it.slotCount} khung rảnh` : ''}
                </option>
              ))}
            </select>
            {selectedInterviewer && (
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                {availSlotsSet.size > 0 ? (
                  <>
                    <span className="font-medium text-emerald-700 dark:text-emerald-300">
                      {hasAvailInVisibleWeek
                        ? `Có ${availSlotsSet.size} giờ rảnh`
                        : `Có ${availSlotsSet.size} giờ rảnh (tuần khác)`}
                    </span>
                    {!hasAvailInVisibleWeek && earliestAvailDate && (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToDate(new Date(`${earliestAvailDate}T00:00:00`))
                        }
                        className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400 cursor-pointer"
                      >
                        Tới ngày {earliestAvailDate.slice(8, 10)}/
                        {earliestAvailDate.slice(5, 7)} →
                      </button>
                    )}
                  </>
                ) : (
                  <span className="text-stone-500 dark:text-slate-400">
                    Phỏng vấn viên này chưa khai báo lịch rảnh.
                  </span>
                )}
              </div>
            )}
            {interviewersError ? (
              <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                {interviewersError}
              </p>
            ) : (
              !loadingInterviewers &&
              interviewersList.length === 0 && (
                <p className="mt-1 text-[11px] text-stone-500 dark:text-slate-400">
                  Chưa có tài khoản phỏng vấn viên nào đang hoạt động.
                </p>
              )
            )}
          </div>

          {/* Booking Slot Information */}
          <div className="space-y-4">
            {/* Selected Date & Start Time */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/40">
              <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 uppercase">
                Thời gian phỏng vấn đã chọn:
              </p>
              <p className="mt-1 text-base font-bold text-emerald-900 dark:text-emerald-200">
                {selectedHour || 'Chưa chọn giờ'}
              </p>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {selectedDate
                  ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                      'vi-VN',
                      {
                        weekday: 'long',
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      },
                    )
                  : selectedInterviewerId
                    ? 'Chọn ô "Khả dụng" trên bảng lịch'
                    : 'Chọn người phỏng vấn trước'}
              </p>
            </div>

            {/* Interview Mode Selector */}
            <div className="space-y-2 rounded-xl border border-stone-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800/80">
              <p className="text-[11px] font-bold uppercase tracking-wide text-stone-600 dark:text-slate-300">
                Hình thức phỏng vấn
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onChangeInterviewMode('ONLINE')
                    if (
                      !interviewLocation.trim() ||
                      interviewLocation === defaultOfflineLocation
                    ) {
                      onChangeInterviewLocation(defaultOnlineLocation)
                    }
                  }}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                    interviewMode === 'ONLINE'
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-200'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  Trực tuyến (Online)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeInterviewMode('OFFLINE')
                    if (
                      !interviewLocation.trim() ||
                      interviewLocation === defaultOnlineLocation
                    ) {
                      onChangeInterviewLocation(defaultOfflineLocation)
                    }
                  }}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                    interviewMode === 'OFFLINE'
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-200'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  Trực tiếp (Offline)
                </button>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-500 dark:text-slate-400 mb-1">
                  {interviewMode === 'ONLINE'
                    ? 'Link họp trực tuyến'
                    : 'Địa điểm phỏng vấn'}
                </label>
                <input
                  type="text"
                  value={interviewLocation}
                  onChange={(e) => onChangeInterviewLocation(e.target.value)}
                  placeholder={
                    interviewMode === 'ONLINE'
                      ? 'https://meet.google.com/...'
                      : 'Địa chỉ văn phòng...'
                  }
                  className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs text-stone-800 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Action buttons */}
            <div className="pt-2 space-y-2.5">
              {canSendInvitationEmail && (
                <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-xs font-semibold text-stone-700 cursor-pointer hover:border-emerald-300 transition dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={sendEmailImmediately}
                    onChange={(e) =>
                      onChangeSendEmailImmediately?.(e.target.checked)
                    }
                    disabled={isSubmitting || isSendingEmail}
                    className="h-3.5 w-3.5 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>Gửi thư mời ngay sau khi đặt lịch</span>
                </label>
              )}

              <button
                type="button"
                disabled={isSubmitting || isSendingEmail || !isSelectedSlotValid}
                onClick={onConfirmBooking}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-500 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-center"
              >
                {isSendingEmail
                  ? 'Đang gửi thư mời...'
                  : isSubmitting
                    ? 'Đang lưu...'
                    : sendEmailImmediately && canSendInvitationEmail
                      ? 'Xác nhận & gửi thư mời'
                      : 'Xác nhận đặt lịch'}
              </button>

              {cv.interview_schedule && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onCancelBooking}
                  className="w-full rounded-xl border border-rose-200 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40 transition cursor-pointer disabled:opacity-50"
                >
                  Hủy lịch hiện tại
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
