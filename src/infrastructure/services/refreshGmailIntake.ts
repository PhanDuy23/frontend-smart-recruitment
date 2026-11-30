import { gmailApi } from './gmailApi'

let pendingSync: ReturnType<typeof gmailApi.sync> | undefined

/** Share an ongoing scan between the intake and recruitment session screens. */
export function refreshGmailIntake() {
  if (!pendingSync) {
    pendingSync = gmailApi.sync(50).finally(() => {
      pendingSync = undefined
    })
  }
  return pendingSync
}
