import {
  type AvailabilitySchedule,
  type CreateAvailabilitySchedulePayload,
  type RecruitmentSessionAvailabilityResponse,
} from '@/domain/models/Availability'
import { type AvailabilityRepository } from '@/application/repositories/AvailabilityRepository'
import HttpClient from '@/infrastructure/http/HttpClient'
import { Endpoints } from '@/shared/endpoints'

type Envelope<T> = { success: boolean; data: T }

export const AvailabilityRepositoryImpl = (): AvailabilityRepository => {
  const client = HttpClient.getAxiosInstance()

  return {
    async listBySession(
      sessionId: string,
      signal?: AbortSignal,
    ): Promise<AvailabilitySchedule[]> {
      const res = await client.get<
        Envelope<RecruitmentSessionAvailabilityResponse>
      >(Endpoints.AvailabilitySchedules.BY_SESSION(sessionId), { signal })
      return res.data?.data?.schedules || []
    },

    async listMine(
      page = 1,
      pageSize = 50,
      signal?: AbortSignal,
    ): Promise<AvailabilitySchedule[]> {
      const res = await client.get<
        Envelope<{ items: AvailabilitySchedule[]; total: number }>
      >(Endpoints.AvailabilitySchedules.ROOT, {
        params: { page, page_size: pageSize },
        signal,
      })
      const raw = res.data?.data as any
      let items: AvailabilitySchedule[] = []
      if (Array.isArray(raw)) items = raw
      else if (raw?.items && Array.isArray(raw.items)) items = raw.items

      // If backend returns list items without slots (original backend behavior), fetch full details with slots
      const detailed = await Promise.all(
        items.map(async (item) => {
          if (item.slots && item.slots.length > 0) return item
          try {
            const detailRes = await client.get<Envelope<AvailabilitySchedule>>(
              Endpoints.AvailabilitySchedules.DETAIL(item.id),
              { signal },
            )
            return detailRes.data?.data || item
          } catch {
            return item
          }
        }),
      )

      return detailed
    },

    async getById(
      id: string,
      signal?: AbortSignal,
    ): Promise<AvailabilitySchedule> {
      const res = await client.get<Envelope<AvailabilitySchedule>>(
        Endpoints.AvailabilitySchedules.DETAIL(id),
        { signal },
      )
      return res.data?.data
    },

    async create(
      payload: CreateAvailabilitySchedulePayload,
    ): Promise<AvailabilitySchedule> {
      const res = await client.post<Envelope<AvailabilitySchedule>>(
        Endpoints.AvailabilitySchedules.ROOT,
        payload,
      )
      return res.data?.data
    },

    async update(
      id: string,
      payload: Partial<CreateAvailabilitySchedulePayload>,
    ): Promise<AvailabilitySchedule> {
      const res = await client.patch<Envelope<AvailabilitySchedule>>(
        Endpoints.AvailabilitySchedules.DETAIL(id),
        payload,
      )
      return res.data?.data
    },

    async delete(id: string): Promise<void> {
      await client.delete(Endpoints.AvailabilitySchedules.DETAIL(id))
    },
  }
}

