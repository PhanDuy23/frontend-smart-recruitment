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

type ApiErrorShape = {
  name?: unknown
  code?: unknown
  status?: unknown
  message?: unknown
  error?: { message?: unknown; status?: unknown } | null
  response?: {
    status?: unknown
    data?: {
      detail?: unknown
      message?: unknown
      error?: { message?: unknown } | null
    } | null
  } | null
}

/** Returns true when an error originates from an aborted/canceled HTTP request. */
export function isRequestCanceled(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as ApiErrorShape
  if (
    e.name === 'CanceledError' ||
    e.name === 'AbortError' ||
    e.code === 'ERR_CANCELED'
  ) {
    return true
  }
  const nested = e.error?.message
  return typeof nested === 'string' && nested.includes('ERR_CANCELED')
}

function formatDetail(detail: unknown): string | undefined {
  if (typeof detail === 'string' && detail.trim()) {
    return detail.trim()
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const msgs = detail
      .map((item) =>
        item && typeof item === 'object' && 'msg' in item
          ? String((item as { msg: unknown }).msg || '').trim()
          : JSON.stringify(item),
      )
      .filter(Boolean)
    if (msgs.length > 0) return msgs.join(', ')
  }
  if (detail !== undefined && detail !== null && typeof detail !== 'string') {
    return JSON.stringify(detail)
  }
  return undefined
}

function normalizeKnownApiMessage(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed === 'HR or HR Manager permission required.') {
    return 'Tài khoản hiện tại không có quyền gửi thư (chỉ HR phụ trách phiên này mới được phép).'
  }
  if (trimmed === 'HR Manager permission required.') {
    return 'Chỉ tài khoản HR Manager mới có quyền thực hiện thao tác này.'
  }
  if (/value is not a valid email address/i.test(trimmed)) {
    return 'Địa chỉ email người nhận không đúng định dạng. Vui lòng kiểm tra lại.'
  }
  return trimmed
}

/**
 * Extracts a human-readable message from FastAPI/Axios or HttpClient FormattedError shapes,
 * falling back to the provided default string when no usable detail exists.
 */
export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (!err || typeof err !== 'object') return fallback
  const e = err as ApiErrorShape

  const detailText = formatDetail(e.response?.data?.detail)
  const candidates = [
    detailText,
    e.response?.data?.message,
    e.response?.data?.error?.message,
    e.error?.message,
    e.message,
  ]

  for (const cand of candidates) {
    if (typeof cand === 'string' && cand.trim()) {
      return normalizeKnownApiMessage(cand)
    }
  }

  const rawStatus = e.error?.status ?? e.response?.status ?? e.status
  const status = typeof rawStatus === 'number' ? rawStatus : undefined
  if (status === 403) {
    return 'Bạn không có quyền thực hiện thao tác này.'
  }
  if (status === 422) {
    return 'Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại.'
  }
  if (status === 409) {
    return 'Không thể thực hiện do trạng thái dữ liệu hiện tại không hợp lệ.'
  }

  return fallback
}
