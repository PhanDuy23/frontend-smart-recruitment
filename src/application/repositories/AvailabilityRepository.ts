import {
  type AvailabilitySchedule,
  type CreateAvailabilitySchedulePayload,
} from '@/domain/models/Availability'

export interface AvailabilityRepository {
  listBySession: (
    sessionId: string,
    signal?: AbortSignal,
  ) => Promise<AvailabilitySchedule[]>
  listMine: (
    page?: number,
    pageSize?: number,
    signal?: AbortSignal,
  ) => Promise<AvailabilitySchedule[]>
  getById: (id: string, signal?: AbortSignal) => Promise<AvailabilitySchedule>
  create: (
    payload: CreateAvailabilitySchedulePayload,
  ) => Promise<AvailabilitySchedule>
  update: (
    id: string,
    payload: Partial<CreateAvailabilitySchedulePayload>,
  ) => Promise<AvailabilitySchedule>
  delete: (id: string) => Promise<void>
}

