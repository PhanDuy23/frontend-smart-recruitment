export interface TextHighlightSummary {
  totalMatches: number
  countsByTerm: Record<string, number>
}

interface NodeSpan {
  node: Text
  parent: Element | null
  start: number
  end: number
}

interface TextRange {
  start: number
  end: number
  term: string
}

const MARK_ATTR = 'data-cv-pdf-highlight'

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildTermRegex(term: string): RegExp | null {
  const cleaned = term.normalize('NFC').trim()
  if (!cleaned) return null
  // Allow flexible whitespace or underscore between parts (e.g. "Test Case" matches "Test_Case")
  const parts = cleaned.split(/[\s_]+/).filter(Boolean)
  if (parts.length === 0) return null
  const patternBody = parts.map(escapeRegex).join('[\\s_]+')
  // Require word/letter/digit boundary on both ends so "SQL" won't hit inside "PostgreSQL"
  return new RegExp(
    `(?<![\\p{L}\\p{N}_])${patternBody}(?![\\p{L}\\p{N}_])`,
    'giu',
  )
}

function buildJoinedView(
  textNodes: Text[],
  insertVirtualSpaces: boolean,
): { joined: string; spans: NodeSpan[] } {
  const spans: NodeSpan[] = []
  let joined = ''

  for (let i = 0; i < textNodes.length; i++) {
    const node = textNodes[i]
    const value = node.nodeValue || ''
    if (!value) continue

    const prev = spans[spans.length - 1]
    if (insertVirtualSpaces && prev) {
      const prevVal = prev.node.nodeValue || ''
      const sameParent = prev.parent === node.parentElement
      if (
        !sameParent &&
        prevVal.length > 0 &&
        !/\s$/.test(prevVal) &&
        !/^\s/.test(value)
      ) {
        joined += ' '
      }
    }

    const start = joined.length
    joined += value
    spans.push({
      node,
      parent: node.parentElement,
      start,
      end: joined.length,
    })
  }

  return { joined, spans }
}

function findNonOverlappingMatches(
  text: string,
  sortedTerms: string[],
): TextRange[] {
  if (!text || sortedTerms.length === 0) return []
  const ranges: TextRange[] = []
  const occupied: Array<{ start: number; end: number }> = []

  const overlaps = (start: number, end: number) =>
    occupied.some((r) => start < r.end && end > r.start)

  for (const term of sortedTerms) {
    const regex = buildTermRegex(term)
    if (!regex) continue
    let m: RegExpExecArray | null
    while ((m = regex.exec(text)) !== null) {
      const start = m.index
      const end = start + m[0].length
      if (end <= start) {
        regex.lastIndex += 1
        continue
      }
      if (!overlaps(start, end)) {
        occupied.push({ start, end })
        ranges.push({ start, end, term })
      }
    }
  }

  return ranges
}

export function clearPdfTextLayerHighlights(container: HTMLElement): void {
  const marks = container.querySelectorAll(`mark[${MARK_ATTR}="true"]`)
  marks.forEach((mark) => {
    const parent = mark.parentNode
    if (!parent) return
    const text = document.createTextNode(mark.textContent || '')
    parent.replaceChild(text, mark)
    parent.normalize()
  })
}

export function applyPdfTextLayerHighlights(
  container: HTMLElement,
  terms: string[],
  activeTerm: string | null = null,
): TextHighlightSummary {
  clearPdfTextLayerHighlights(container)

  const uniqueTerms: string[] = []
  const seen = new Set<string>()
  for (const raw of terms) {
    const trimmed = raw.normalize('NFC').trim()
    const key = trimmed.toLowerCase()
    if (!trimmed || seen.has(key)) continue
    seen.add(key)
    uniqueTerms.push(trimmed)
  }

  const countsByTerm: Record<string, number> = {}
  for (const t of uniqueTerms) {
    countsByTerm[t] = 0
  }

  if (uniqueTerms.length === 0) {
    return { totalMatches: 0, countsByTerm }
  }

  // Match longer phrases first
  const sortedTerms = [...uniqueTerms].sort((a, b) => b.length - a.length)

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  const textNodes: Text[] = []
  let current: Node | null
  while ((current = walker.nextNode()) !== null) {
    const t = current as Text
    if (!t.nodeValue) continue
    const el = t.parentElement
    if (el?.closest('.endOfContent')) continue
    textNodes.push(t)
  }

  if (textNodes.length === 0) {
    return { totalMatches: 0, countsByTerm }
  }

  // Pass 1: direct concatenation (handles kerning-split words like "Py"+"thon")
  const rawView = buildJoinedView(textNodes, false)
  const rawRanges = findNonOverlappingMatches(rawView.joined, sortedTerms)

  // Map raw ranges onto per-node slices
  const nodeRanges = new Map<Text, TextRange[]>()
  const addNodeSlice = (node: Text, start: number, end: number, term: string) => {
    if (end <= start) return
    const list = nodeRanges.get(node) || []
    if (list.some((r) => start < r.end && end > r.start)) return
    list.push({ start, end, term })
    nodeRanges.set(node, list)
  }

  const matchedOccurrences: Array<{ term: string; key: string }> = []

  const projectMatches = (view: { spans: NodeSpan[] }, ranges: TextRange[]) => {
    for (const r of ranges) {
      let touched = false
      for (const span of view.spans) {
        if (span.end <= r.start) continue
        if (span.start >= r.end) break
        const localStart = Math.max(0, r.start - span.start)
        const localEnd = Math.min(span.end - span.start, r.end - span.start)
        if (localEnd > localStart) {
          addNodeSlice(span.node, localStart, localEnd, r.term)
          touched = true
        }
      }
      if (touched) {
        matchedOccurrences.push({ term: r.term, key: r.term.toLowerCase() })
      }
    }
  }

  projectMatches(rawView, rawRanges)

  // Pass 2: spaced concatenation (handles multi-word phrases split across PDF spans without space glyphs)
  const spacedView = buildJoinedView(textNodes, true)
  if (spacedView.joined !== rawView.joined) {
    const spacedRanges = findNonOverlappingMatches(
      spacedView.joined,
      sortedTerms.filter((t) => /[\s_]/.test(t)),
    )
    // Only add spaced matches that don't collide with already highlighted slices
    const filteredSpaced: TextRange[] = []
    for (const r of spacedRanges) {
      let collides = false
      for (const span of spacedView.spans) {
        if (span.end <= r.start) continue
        if (span.start >= r.end) break
        const localStart = Math.max(0, r.start - span.start)
        const localEnd = Math.min(span.end - span.start, r.end - span.start)
        const existing = nodeRanges.get(span.node)
        if (
          existing &&
          existing.some((ex) => localStart < ex.end && localEnd > ex.start)
        ) {
          collides = true
          break
        }
      }
      if (!collides) filteredSpaced.push(r)
    }
    projectMatches(spacedView, filteredSpaced)
  }

  // Wrap matched ranges in each Text node with <mark>
  const activeKey = activeTerm ? activeTerm.normalize('NFC').trim().toLowerCase() : null
  for (const [node, ranges] of nodeRanges.entries()) {
    const parent = node.parentNode
    const text = node.nodeValue || ''
    if (!parent || !text) continue

    ranges.sort((a, b) => a.start - b.start)
    const frag = document.createDocumentFragment()
    let cursor = 0

    for (const range of ranges) {
      if (range.start > cursor) {
        frag.appendChild(document.createTextNode(text.slice(cursor, range.start)))
      }
      const mark = document.createElement('mark')
      mark.setAttribute(MARK_ATTR, 'true')
      mark.setAttribute('data-cv-term', range.term)
      const isFocused = activeKey !== null && range.term.toLowerCase() === activeKey
      mark.className = isFocused ? 'cv-pdf-mark cv-pdf-mark-active' : 'cv-pdf-mark'
      mark.textContent = text.slice(range.start, range.end)
      frag.appendChild(mark)
      cursor = range.end
    }

    if (cursor < text.length) {
      frag.appendChild(document.createTextNode(text.slice(cursor)))
    }
    parent.replaceChild(frag, node)
  }

  for (const occ of matchedOccurrences) {
    countsByTerm[occ.term] = (countsByTerm[occ.term] || 0) + 1
  }

  return {
    totalMatches: matchedOccurrences.length,
    countsByTerm,
  }
}

export function updateActivePdfHighlightTerm(
  container: HTMLElement,
  activeTerm: string | null,
): HTMLElement | null {
  const marks = container.querySelectorAll<HTMLElement>(`mark[${MARK_ATTR}="true"]`)
  const activeKey = activeTerm ? activeTerm.normalize('NFC').trim().toLowerCase() : null
  let firstMatch: HTMLElement | null = null

  marks.forEach((mark) => {
    const term = (mark.getAttribute('data-cv-term') || '').toLowerCase()
    const isFocused = activeKey !== null && term === activeKey
    mark.className = isFocused ? 'cv-pdf-mark cv-pdf-mark-active' : 'cv-pdf-mark'
    if (isFocused && !firstMatch) {
      firstMatch = mark
    }
  })

  return firstMatch
}
