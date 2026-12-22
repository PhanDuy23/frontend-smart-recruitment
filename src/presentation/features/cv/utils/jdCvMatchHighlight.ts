// Hàm tách đoạn văn bản để highlight nội dung khớp giữa JD và CV.
export interface TextSegment {
  text: string
  matched: boolean
}

export interface PairHighlightResult {
  jdSegments: TextSegment[]
  cvSegments: TextSegment[]
  matchedTerms: string[]
}

interface Token {
  raw: string
  norm: string
  start: number
  end: number
  isPureStopword: boolean
  isNoiseSingle: boolean
  breaksPhraseBefore: boolean
}

interface Span {
  start: number
  end: number
}

const STRUCTURAL_LABEL_PATTERN =
  /(?:^|\n|\|\s*)(?:Vị trí|Cấp bậc|KN|Lĩnh vực|Trọng tâm|Mô tả|Kỹ năng yêu cầu|Kỹ năng nên có|Kỹ năng đã chứng minh|Kỹ năng|Tóm tắt|Kinh nghiệm|Thời lượng|Học vấn|Ngôn ngữ|Chứng chỉ yêu cầu|Chứng chỉ nên có|Dự án|Vai trò|Công ty|Loại|Trách nhiệm|Thành tựu|Bằng chứng)\s*:\s*/gi

const PURE_STOPWORDS = new Set([
  // Vietnamese function words
  'và',
  'của',
  'với',
  'trong',
  'cho',
  'từ',
  'đến',
  'các',
  'những',
  'là',
  'có',
  'được',
  'không',
  'khi',
  'như',
  'hoặc',
  'theo',
  'về',
  'trên',
  'dưới',
  'tại',
  'qua',
  'bằng',
  'này',
  'đó',
  'nào',
  'mỗi',
  'mọi',
  'cùng',
  'nếu',
  'thì',
  'mà',
  'để',
  'vào',
  'ra',
  'lên',
  'xuống',
  'lại',
  'hơn',
  'nhất',
  'rất',
  'đã',
  'đang',
  'sẽ',
  'cần',
  'phải',
  'nên',
  // English function words
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'into',
  'onto',
  'upon',
  'your',
  'our',
  'their',
  'are',
  'was',
  'were',
  'been',
  'being',
  'have',
  'has',
  'had',
  'can',
  'will',
  'would',
  'should',
  'could',
  'in',
  'on',
  'at',
  'to',
  'of',
  'by',
  'as',
  'or',
  'an',
  'a',
  'is',
  'be',
  'it',
  'its',
  'not',
  'but',
  'than',
  'then',
  'such',
  'both',
  'all',
  'any',
  'more',
  'most',
  'some',
  'other',
  'over',
  'under',
  'about',
  'across',
  'through',
  'during',
  'before',
  'after',
  'between',
  'above',
  'below',
])

const SINGLE_NOISE_WORDS = new Set([
  ...PURE_STOPWORDS,
  // Vietnamese generic CV/JD nouns, verbs & units
  'tháng',
  'năm',
  'ngày',
  'tối',
  'thiểu',
  'đa',
  'yêu',
  'cầu',
  'ưu',
  'tiên',
  'kinh',
  'nghiệm',
  'làm',
  'việc',
  'phát',
  'triển',
  'xây',
  'dựng',
  'thiết',
  'kế',
  'quản',
  'lý',
  'sử',
  'dụng',
  'tham',
  'gia',
  'hiểu',
  'biết',
  'hỗ',
  'trợ',
  'công',
  'ứng',
  'dụng',
  'phần',
  'mềm',
  'hệ',
  'thống',
  'kỹ',
  'năng',
  'vị',
  'trí',
  'cấp',
  'bậc',
  'mô',
  'tả',
  'dự',
  'án',
  'ty',
  'vai',
  'trò',
  'chuyên',
  'ngành',
  'tốt',
  'cao',
  'mới',
  'khác',
  'chính',
  'trực',
  'tiếp',
  // English generic CV/JD words
  'proven',
  'years',
  'year',
  'months',
  'month',
  'experience',
  'experiences',
  'work',
  'working',
  'skills',
  'skill',
  'team',
  'teams',
  'using',
  'used',
  'use',
  'build',
  'building',
  'develop',
  'developing',
  'development',
  'design',
  'designing',
  'system',
  'systems',
  'project',
  'projects',
  'good',
  'strong',
  'basic',
  'knowledge',
  'ability',
  'able',
  'level',
  'role',
  'position',
  'required',
  'preferred',
  'description',
  'summary',
  'minimum',
  'maximum',
  'least',
  'etc',
  'corp',
  'company',
  'including',
  'include',
])

const ALLOWED_TWO_CHAR_TECH = new Set([
  'ai',
  'ui',
  'ux',
  'qa',
  'qc',
  'db',
  'js',
  'ts',
  'go',
  'c#',
  'r#',
  'f#',
  'ml',
  'dl',
  'bi',
  'ci',
  'cd',
  'os',
  'io',
  'vr',
  'ar',
  'hr',
  'it',
  'pm',
  'ba',
  'fe',
  'be',
])

function isNumericToken(norm: string): boolean {
  return /^\d+(?:[.,]\d+)?\+?$/.test(norm)
}

function getIgnoredSpans(text: string): Span[] {
  const spans: Span[] = []
  STRUCTURAL_LABEL_PATTERN.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = STRUCTURAL_LABEL_PATTERN.exec(text)) !== null) {
    let start = match.index
    const matched = match[0]
    if (matched.startsWith('\n') || matched.startsWith('|')) {
      start += 1
    }
    spans.push({ start, end: match.index + matched.length })
  }
  return spans
}

function isInsideIgnored(start: number, end: number, ignored: Span[]): boolean {
  return ignored.some((span) => start < span.end && end > span.start)
}

function tokenize(text: string): Token[] {
  const ignored = getIgnoredSpans(text)
  const tokenRegex =
    /(?:\.[A-Za-z0-9]+|[\p{L}\p{N}]+(?:[+#._-][\p{L}\p{N}#]+)*[+#]*)/gu
  const tokens: Token[] = []

  let match: RegExpExecArray | null
  while ((match = tokenRegex.exec(text)) !== null) {
    const raw = match[0]
    const start = match.index
    const end = start + raw.length
    if (isInsideIgnored(start, end, ignored)) {
      continue
    }

    const prevToken = tokens[tokens.length - 1]
    const gap = prevToken ? text.slice(prevToken.end, start) : ''
    const breaksPhraseBefore =
      !prevToken ||
      gap.includes('\n') ||
      (gap.trim().length > 0 && gap.trim() !== '/')

    const norm = raw.normalize('NFC').toLowerCase()
    const isPureStopword = PURE_STOPWORDS.has(norm)
    const numeric = isNumericToken(norm)
    const tooShort = norm.length < 2 || (norm.length === 2 && !ALLOWED_TWO_CHAR_TECH.has(norm))
    const isNoiseSingle =
      numeric ||
      tooShort ||
      SINGLE_NOISE_WORDS.has(norm)

    tokens.push({
      raw,
      norm,
      start,
      end,
      isPureStopword,
      isNoiseSingle,
      breaksPhraseBefore,
    })
  }
  return tokens
}

function isValidPhraseSlice(slice: Token[]): boolean {
  if (slice.length < 2) return false
  const first = slice[0]
  const last = slice[slice.length - 1]
  if (first.isPureStopword || last.isPureStopword) return false
  if (isNumericToken(first.norm) || isNumericToken(last.norm)) return false
  return slice.some((t) => !t.isNoiseSingle)
}

function collectNgramKeys(tokens: Token[], maxN = 5): Set<string> {
  const keys = new Set<string>()
  for (let i = 0; i < tokens.length; i++) {
    for (let n = 2; n <= maxN && i + n <= tokens.length; n++) {
      if (tokens[i + n - 1].breaksPhraseBefore) break
      const slice = tokens.slice(i, i + n)
      if (!isValidPhraseSlice(slice)) continue
      keys.add(slice.map((t) => t.norm).join(' '))
    }
  }
  return keys
}

function findMatchedSpans(
  tokens: Token[],
  sharedPhrases: Set<string>,
  sharedSingles: Set<string>,
  maxN = 5,
): Span[] {
  const used = new Array<boolean>(tokens.length).fill(false)
  const spans: Span[] = []

  // Longest phrases first
  for (let n = maxN; n >= 2; n--) {
    for (let i = 0; i + n <= tokens.length; i++) {
      let contiguous = true
      for (let k = i; k < i + n; k++) {
        if (used[k] || (k > i && tokens[k].breaksPhraseBefore)) {
          contiguous = false
          break
        }
      }
      if (!contiguous) continue
      const slice = tokens.slice(i, i + n)
      const key = slice.map((t) => t.norm).join(' ')
      if (!sharedPhrases.has(key)) continue
      for (let k = i; k < i + n; k++) used[k] = true
      spans.push({ start: slice[0].start, end: slice[n - 1].end })
    }
  }

  // Remaining matching single tokens
  for (let i = 0; i < tokens.length; i++) {
    if (used[i]) continue
    const token = tokens[i]
    if (token.isNoiseSingle) continue
    if (!sharedSingles.has(token.norm)) continue
    used[i] = true
    spans.push({ start: token.start, end: token.end })
  }

  spans.sort((a, b) => a.start - b.start)
  return spans
}

function sliceToSegments(text: string, spans: Span[]): TextSegment[] {
  if (!text) return []
  if (spans.length === 0) return [{ text, matched: false }]

  const segments: TextSegment[] = []
  let cursor = 0
  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ text: text.slice(cursor, span.start), matched: false })
    }
    segments.push({ text: text.slice(span.start, span.end), matched: true })
    cursor = span.end
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), matched: false })
  }
  return segments
}

export function computePairHighlights(
  jdContent: string | null | undefined,
  cvContent: string | null | undefined,
): PairHighlightResult {
  const jdText = jdContent || ''
  const cvText = cvContent || ''

  if (!jdText || !cvText) {
    return {
      jdSegments: jdText ? [{ text: jdText, matched: false }] : [],
      cvSegments: cvText ? [{ text: cvText, matched: false }] : [],
      matchedTerms: [],
    }
  }

  const jdTokens = tokenize(jdText)
  const cvTokens = tokenize(cvText)

  const jdPhrases = collectNgramKeys(jdTokens)
  const cvPhrases = collectNgramKeys(cvTokens)
  const sharedPhrases = new Set<string>()
  for (const key of jdPhrases) {
    if (cvPhrases.has(key)) sharedPhrases.add(key)
  }

  const jdSingles = new Set(
    jdTokens.filter((t) => !t.isNoiseSingle).map((t) => t.norm),
  )
  const cvSingles = new Set(
    cvTokens.filter((t) => !t.isNoiseSingle).map((t) => t.norm),
  )
  const sharedSingles = new Set<string>()
  for (const key of jdSingles) {
    if (cvSingles.has(key)) sharedSingles.add(key)
  }

  const jdSpans = findMatchedSpans(jdTokens, sharedPhrases, sharedSingles)
  const cvSpans = findMatchedSpans(cvTokens, sharedPhrases, sharedSingles)

  const seenTerms = new Set<string>()
  const matchedTerms: string[] = []
  for (const span of jdSpans) {
    const rawTerm = jdText.slice(span.start, span.end).trim()
    const key = rawTerm.normalize('NFC').toLowerCase()
    if (!rawTerm || seenTerms.has(key)) continue
    seenTerms.add(key)
    matchedTerms.push(rawTerm)
  }

  return {
    jdSegments: sliceToSegments(jdText, jdSpans),
    cvSegments: sliceToSegments(cvText, cvSpans),
    matchedTerms,
  }
}

export function collectAllMatchedTerms(
  pairs: ReadonlyArray<{
    jd_content?: string | null
    cv_content?: string | null
  }> | null | undefined,
): string[] {
  if (!pairs || pairs.length === 0) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const pair of pairs) {
    const { matchedTerms } = computePairHighlights(
      pair.jd_content,
      pair.cv_content,
    )
    for (const term of matchedTerms) {
      const key = term.normalize('NFC').toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        result.push(term)
      }
    }
  }
  return result
}
