// Tiện ích cache và prefetch file Blob CV bằng TanStack Query.
import { type CVRepositoryImpl } from '@/infrastructure/repositories/CVRepositoryImpl'

/** Cache window for downloaded CV file Blobs (10 min fresh, 15 min in RAM). */
export const CV_FILE_STALE_TIME = 10 * 60_000
export const CV_FILE_GC_TIME = 15 * 60_000

export function getCvFileQueryKey(cvId: string) {
  return ['cv-file-blob', cvId] as const
}

export function getCvFileQueryOptions(
  cvId: string,
  cvRepository: Pick<ReturnType<typeof CVRepositoryImpl>, 'downloadCvFile'>,
) {
  return {
    queryKey: getCvFileQueryKey(cvId),
    queryFn: () => cvRepository.downloadCvFile(cvId),
    staleTime: CV_FILE_STALE_TIME,
    gcTime: CV_FILE_GC_TIME,
    retry: 1,
  }
}
