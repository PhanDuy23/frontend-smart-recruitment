export interface FormattedErrorDetail {
  message: string
  status?: number
  timestamp: string
  path?: string
}

export interface FormattedError {
  error: FormattedErrorDetail
}

export const getFormattedErrorMessage = (
  formattedError: unknown,
  fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.',
) => {
  const error = formattedError as Partial<FormattedError>

  return error.error?.message || fallback
}
