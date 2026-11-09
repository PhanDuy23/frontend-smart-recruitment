import HttpClient from '@/infrastructure/http/HttpClient'
export async function downloadJdPdf(
  id: string,
  role: 'hiring_manager' | 'hr_manager',
): Promise<Blob> {
  const prefix =
    role === 'hr_manager'
      ? 'api/v1/hr-manager/jds'
      : 'api/v1/hiring-manager/jds'
  const response = await HttpClient.getAxiosInstance().get<Blob>(
    `${prefix}/${encodeURIComponent(id)}/pdf`,
    { responseType: 'blob', timeout: 60000 },
  )
  return response.data
}
