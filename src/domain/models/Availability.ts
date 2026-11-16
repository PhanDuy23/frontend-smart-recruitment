export interface AvailabilitySlot {
  id?: string
  schedule_id?: string
  slot_date: string // YYYY-MM-DD
  start_time: string // HH:mm:ss or HH:mm
  end_time: string // HH:mm:ss or HH:mm
  created_at?: string
  updated_at?: string
}

export interface AvailabilitySchedule {
  id: string
  user_id: string
  user_fullname?: string | null
  user_email?: string | null
  recruitment_session_id?: string | null
  name: string
  description?: string | null
  timezone: string
  status: 'active' | 'archived' | string
  created_at: string
  updated_at: string
  slots: AvailabilitySlot[]
}

export interface RecruitmentSessionAvailabilityResponse {
  recruitment_session_id: string
  schedules: AvailabilitySchedule[]
}

export interface CreateAvailabilitySchedulePayload {
  name: string
  description?: string | null
  timezone?: string
  recruitment_session_id?: string | null
  slots?: Array<{
    slot_date: string
    start_time: string
    end_time: string
  }>
}

