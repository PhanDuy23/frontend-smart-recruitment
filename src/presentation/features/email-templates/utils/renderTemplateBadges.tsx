import { type ReactNode } from 'react'

export interface VariableMeta {
  key: string
  label: string
}

export const KNOWN_TEMPLATE_VARIABLES: Record<string, string> = {
  candidate_name: 'Tên ứng viên',
  candidate_email: 'Email ứng viên',
  candidate_phone: 'Điện thoại ứng viên',
  position: 'Vị trí ứng tuyển',
  interview_schedule: 'Thời gian PV',
  interview_time: 'Thời gian PV',
  interview_mode: 'Hình thức PV',
  interview_location: 'Địa điểm / Link',
  company_name: 'Tên công ty',
  company_address: 'Địa chỉ công ty',
  company_phone: 'Điện thoại công ty',
  company_email: 'Email công ty',
  company_website: 'Website công ty',
  company_signature: 'Chữ ký công ty',
  hr_name: 'Tên HR',
  hr_email: 'Email HR',
  hr_phone: 'Điện thoại HR',
  salary: 'Mức lương',
  start_date: 'Ngày nhận việc',
  deadline: 'Hạn phản hồi',
}

/**
 * Parses text containing {{variable_key}} and renders them as styled badges.
 */
export function renderTemplateBadges(
  text: string,
  customVariables?: VariableMeta[]
): ReactNode[] {
  if (!text) return []

  const varMap = new Map<string, string>()
  Object.entries(KNOWN_TEMPLATE_VARIABLES).forEach(([k, v]) => varMap.set(k, v))
  if (customVariables) {
    customVariables.forEach((cv) => varMap.set(cv.key, cv.label))
  }

  // Regex matches {{variable_name}}
  const parts = text.split(/(\{\{[a-zA-Z0-9_-]+\}\})/g)

  return parts.map((part, index) => {
    const match = part.match(/^\{\{([a-zA-Z0-9_-]+)\}\}$/)
    if (match) {
      const key = match[1]
      const label = varMap.get(key) || key

      return (
        <span
          key={`badge-${key}-${index}`}
          className="inline-flex items-center mx-0.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/80 align-baseline select-none shadow-2xs"
          title={`Mã biến: {{${key}}}`}
        >
          <span>{label}</span>
        </span>
      )
    }

    return <span key={`text-${index}`}>{part}</span>
  })
}

/**
 * Creates a non-editable Badge HTML element for ContentEditable editors.
 */
export function createBadgeElement(key: string, label: string): HTMLSpanElement {
  const span = document.createElement('span')
  span.contentEditable = 'false'
  span.setAttribute('data-template-var', key)
  span.className =
    'inline-flex items-center mx-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/80 align-baseline select-none cursor-default'
  span.textContent = label
  return span
}

/**
 * Parses template text and populates a ContentEditable container with text & badge elements.
 */
export function textToDom(
  text: string,
  varMap: Record<string, string>,
  container: HTMLElement,
) {
  container.innerHTML = ''
  if (!text) return

  const lines = text.split('\n')
  lines.forEach((line, index) => {
    if (index > 0) {
      container.appendChild(document.createElement('br'))
    }
    if (!line) return

    const parts = line.split(/(\{\{[a-zA-Z0-9_-]+\}\})/g)
    parts.forEach((part) => {
      const match = part.match(/^\{\{([a-zA-Z0-9_-]+)\}\}$/)
      if (match) {
        const key = match[1]
        const label = varMap[key] || key
        container.appendChild(createBadgeElement(key, label))
      } else if (part) {
        container.appendChild(document.createTextNode(part))
      }
    })
  })
}

/**
 * Extracts raw template text with {{variable_name}} tokens from a ContentEditable container.
 */
export function domToText(container: HTMLElement): string {
  let result = ''
  function traverse(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      result += node.textContent || ''
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement
      if (el.hasAttribute('data-template-var')) {
        const key = el.getAttribute('data-template-var')
        result += `{{${key}}}`
      } else if (el.tagName === 'BR') {
        result += '\n'
      } else if (el.tagName === 'DIV' || el.tagName === 'P') {
        if (result.length > 0 && !result.endsWith('\n')) {
          result += '\n'
        }
        for (let i = 0; i < el.childNodes.length; i++) {
          traverse(el.childNodes[i])
        }
      } else {
        for (let i = 0; i < el.childNodes.length; i++) {
          traverse(el.childNodes[i])
        }
      }
    }
  }
  for (let i = 0; i < container.childNodes.length; i++) {
    traverse(container.childNodes[i])
  }
  return result
}

/**
 * Replaces all {{variable_name}} tokens in text with values from vars map.
 */
export function interpolateVariables(
  text: string,
  vars: Record<string, string>,
): string {
  if (!text) return ''
  return text.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (match, key) => {
    if (vars[key] !== undefined && vars[key] !== null && vars[key] !== '') {
      return vars[key]
    }
    return match
  })
}

/**
 * Renders preview text where resolved variables are highlighted as filled badges,
 * and unresolved ones are highlighted as warning badges.
 */
export function renderFilledPreview(text: string, vars: Record<string, string>) {
  if (!text) return null
  const parts = text.split(/(\{\{[a-zA-Z0-9_-]+\}\})/g)
  return parts.map((part, index) => {
    const match = part.match(/^\{\{([a-zA-Z0-9_-]+)\}\}$/)
    if (match) {
      const key = match[1]
      const filled = vars[key]
      if (filled) {
        return (
          <span
            key={`filled-${key}-${index}`}
            className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/80 align-baseline select-none"
            title={`Đã điền tự động từ biến: {{${key}}}`}
          >
            {filled}
          </span>
        )
      }
      return (
        <span
          key={`unfilled-${key}-${index}`}
          className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-700/80 align-baseline select-none"
          title={`Biến chưa có dữ liệu: {{${key}}}`}
        >
          {`{{${key}}}`}
        </span>
      )
    }
    return <span key={`txt-${index}`}>{part}</span>
  })
}

/**
 * Finds all unresolved {{variable_name}} placeholders in text (deduplicated).
 */
export function findUnresolvedVariables(
  text: string,
): Array<{ key: string; label: string }> {
  if (!text) return []
  const seen = new Set<string>()
  const missing: Array<{ key: string; label: string }> = []
  const regex = /\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(text)) !== null) {
    const key = match[1]
    if (!seen.has(key)) {
      seen.add(key)
      missing.push({
        key,
        label: KNOWN_TEMPLATE_VARIABLES[key] || key,
      })
    }
  }
  return missing
}

/**
 * Returns a human-readable Vietnamese error listing every missing variable in subject/body,
 * or null if all variables are resolved.
 */
export function formatMissingVariablesError(
  subject: string,
  body: string,
): string | null {
  const missing = findUnresolvedVariables(`${subject}\n${body}`)
  if (missing.length === 0) return null
  const list = missing.map((m) => `${m.label} ({{${m.key}}})`).join(', ')
  return `Chưa điền đủ biến trong thư: ${list}. Vui lòng bổ sung dữ liệu hoặc xóa biến trước khi gửi.`
}

/**
 * Extracts a clear, human-readable error message from HttpClient FormattedError or raw AxiosError.
 */
export function extractApiErrorMessage(err: unknown, fallback: string): string {
  const anyErr = err as any
  const status: number | undefined =
    anyErr?.error?.status ?? anyErr?.response?.status ?? anyErr?.status

  const detail = anyErr?.response?.data?.detail
  const detailText =
    typeof detail === 'string'
      ? detail
      : Array.isArray(detail)
        ? detail.map((d: any) => d?.msg || JSON.stringify(d)).join(', ')
        : undefined

  const rawMsg: string | undefined =
    anyErr?.error?.message ||
    detailText ||
    anyErr?.response?.data?.message ||
    anyErr?.response?.data?.error?.message ||
    anyErr?.message

  if (rawMsg && rawMsg.trim()) {
    const trimmed = rawMsg.trim()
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

  if (status === 403) {
    return 'Bạn không có quyền thực hiện thao tác này (chỉ HR phụ trách phiên này mới được soạn và gửi thư).'
  }
  if (status === 422) {
    return 'Dữ liệu thư chưa hợp lệ hoặc còn thiếu biến cần điền.'
  }
  if (status === 409) {
    return 'Không thể thực hiện do trạng thái CV hoặc phiên tuyển dụng không hợp lệ.'
  }

  return fallback
}
