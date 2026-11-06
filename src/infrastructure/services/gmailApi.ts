/**
 * Legacy service adapter — delegates to EmailCvRepositoryImpl.
 * Re-exports domain models for backwards compatibility.
 */

import axios from 'axios'
import { EmailCvRepositoryImpl } from '@/infrastructure/repositories/EmailCvRepositoryImpl'

export {
  type GmailConnection,
  type GmailImportItem,
  type GmailSyncResult,
  type IntakeStatus,
  type IntakeView,
  type IntakeItem,
  type IntakePage,
  type IntakeSession,
  type IntakeDecision,
} from '@/domain/models/EmailCvIntake'

export function gmailError(error: unknown): string {
  if (!axios.isAxiosError(error))
    return 'Không thể thực hiện thao tác. Vui lòng thử lại.'
  if (error.code === 'ECONNABORTED')
    return 'Hết thời gian chờ. Vui lòng kiểm tra lại danh sách CV tiếp nhận.'
  if (!error.response)
    return 'Không kết nối được backend. Kiểm tra backend và cấu hình proxy.'
  if (error.response.status === 401)
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
  if (error.response.status === 403)
    return 'Tài khoản không có quyền thực hiện thao tác này.'
  const data = error.response.data
  return typeof data?.detail === 'string'
    ? data.detail
    : typeof data?.message === 'string'
      ? data.message
      : 'Không thể xử lý yêu cầu. Vui lòng thử lại.'
}

const impl = EmailCvRepositoryImpl()

export const gmailApi = {
  connection: impl.connection,
  start: impl.startOAuth,
  sync: impl.sync,
}

export const intakeApi = {
  list: impl.listIntake,
  detail: impl.intakeDetail,
  sessions: impl.intakeSessions,
  decide: impl.decideIntake,
  file: impl.downloadIntakeFile,
}
