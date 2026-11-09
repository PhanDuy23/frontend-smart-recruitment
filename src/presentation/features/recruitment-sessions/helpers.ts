import { type SessionCvItem } from '@/domain/models/RecruitmentSession'

export function formatDate(dStr?: string | null): string {
  if (!dStr) return '--'
  const d = new Date(dStr)
  if (Number.isNaN(d.getTime())) return dStr
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

export function getHrInitial(name?: string | null): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  return (parts[parts.length - 1]?.[0] || '?').toUpperCase()
}

export interface ParsedCandidateInfo {
  displayName: string
  contactSubtitle: string
  experience: string
  isFresherOrNoExp: boolean
}

/**
 * Smartly parse and clean up candidate display details:
 * - Cleans raw filenames or underscore strings (e.g. "Le_Thanh_Loc_Data_Engineer_2yrs" -> "Le Thanh Loc")
 * - Extracts experience from months, labels, filename, or summary (e.g. "2yrs" -> "2 năm kinh nghiệm")
 * - Handles Fresher session fallback gracefully instead of "Chưa có dữ liệu kinh nghiệm"
 * - Formats contact subtitle (email • phone or role • manual upload)
 */
export function parseCandidateInfo(
  cv: SessionCvItem,
  sessionLevel?: string | null
): ParsedCandidateInfo {
  const rawName = (cv.full_name || '').trim()
  const isGeneric =
    !rawName ||
    rawName.toLowerCase() === 'manual-upload' ||
    rawName === '--' ||
    rawName.toLowerCase() === 'ứng viên tải lên'

  // Determine starting candidate name string (from full_name or file_name)
  let nameSource = isGeneric ? cv.file_name || '' : rawName
  // Strip file extension (.pdf, .docx, .doc)
  nameSource = nameSource.replace(/\.[^/.]+$/, '')
  // Strip common file prefixes
  nameSource = nameSource.replace(/^(cv|resume|hoso|ho_so)[-_ ]+/i, '')

  let extractedRole: string | null = null
  let extractedExp: string | null = null

  // Extract experience suffix from name/file (e.g. _2yrs, _1yr, _2_years, _3nam, _6thang)
  const expMatch = nameSource.match(/[-_ ](\d+)\s*(?:yrs|yr|years?|n[aă]m|th[aá]ng)/i)
  if (expMatch) {
    const num = expMatch[1]
    const isMonth = /th[aá]ng/i.test(expMatch[0])
    extractedExp = isMonth ? `${num} tháng` : `${num} năm kinh nghiệm`
    nameSource = nameSource.replace(expMatch[0], '')
  }

  // Extract common job title suffixes (e.g. _Data_Engineer, _Backend_Developer, etc.)
  const titleMatch = nameSource.match(
    /[-_ ](Data[ _]Engineer|Software[ _]Engineer|Frontend(?:[ _]Developer)?|Backend(?:[ _]Developer)?|Fullstack(?:[ _]Developer)?|DevOps|Tester|QA|BA|Fresher|Junior|Senior|Intern)/i
  )
  if (titleMatch) {
    extractedRole = titleMatch[1].replace(/[_-]/g, ' ')
    nameSource = nameSource.replace(titleMatch[0], '')
  }

  // Clean remaining underscores/hyphens into spaces
  const cleanName = nameSource.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  const displayName = cleanName || (isGeneric ? 'Ứng viên tải lên' : rawName)

  // Format contact subtitle
  const cleanEmail =
    cv.email &&
    cv.email.toLowerCase() !== 'manual-upload' &&
    cv.email !== '--' &&
    cv.email.includes('@')
      ? cv.email
      : null
  const cleanPhone =
    cv.phone &&
    cv.phone !== '--' &&
    cv.phone.toLowerCase() !== 'manual-upload'
      ? cv.phone
      : null

  let contactSubtitle = ''
  if (cleanEmail && cleanPhone) {
    contactSubtitle = `${cleanEmail} • ${cleanPhone}`
  } else if (cleanEmail) {
    contactSubtitle = cleanEmail
  } else if (cleanPhone) {
    contactSubtitle = cleanPhone
  } else if (extractedRole) {
    contactSubtitle = `${extractedRole} • Tải lên thủ công`
  } else {
    contactSubtitle = 'Tải lên thủ công'
  }

  // Format experience
  let experience = ''
  let isFresherOrNoExp = false

  if (cv.total_months_of_experience && cv.total_months_of_experience > 0) {
    const months = cv.total_months_of_experience
    if (months < 12) {
      experience = `${months} tháng`
    } else {
      const years = months / 12
      experience = Number.isInteger(years) ? `${years} năm` : `${years.toFixed(1)} năm`
    }
  } else if (
    cv.experience_label &&
    cv.experience_label !== 'Chưa có dữ liệu kinh nghiệm'
  ) {
    experience = cv.experience_label
  } else if (extractedExp) {
    experience = extractedExp
  } else if (cv.file_name) {
    const fnMatch = cv.file_name.match(/(\d+)\s*(?:yrs|yr|years?|n[aă]m)/i)
    if (fnMatch) {
      experience = `${fnMatch[1]} năm kinh nghiệm`
    }
  }

  // Check summary if still not found
  if (!experience && cv.summary) {
    const sumMatch = cv.summary.match(
      /(\d+)\s*(?:năm|years?)\s*(?:kinh nghiệm|experience)?/i
    )
    if (sumMatch) {
      experience = `${sumMatch[1]} năm kinh nghiệm`
    }
  }

  // Clean fallback for missing experience
  if (!experience) {
    const isFresherLevel =
      sessionLevel?.toLowerCase().includes('fresher') ||
      sessionLevel?.toLowerCase().includes('intern') ||
      cv.title?.toLowerCase().includes('fresher') ||
      cv.title?.toLowerCase().includes('intern')

    if (isFresherLevel) {
      experience = 'Fresher (< 1 năm)'
      isFresherOrNoExp = true
    } else {
      experience = 'Chưa có kinh nghiệm'
      isFresherOrNoExp = true
    }
  }

  return {
    displayName,
    contactSubtitle,
    experience,
    isFresherOrNoExp,
  }
}


