import { describe, expect, it } from 'vitest'
import {
  applyPdfTextLayerHighlights,
  clearPdfTextLayerHighlights,
  updateActivePdfHighlightTerm,
} from '@/presentation/features/cv/utils/pdfTextHighlight'

function buildLayer(chunks: string[]): HTMLDivElement {
  const container = document.createElement('div')
  container.className = 'textLayer'
  for (const text of chunks) {
    const span = document.createElement('span')
    span.textContent = text
    container.appendChild(span)
  }
  return container
}

describe('pdfTextHighlight', () => {
  it('highlights single terms, kerning-split words, and multi-word phrases across PDF spans', () => {
    const layer = buildLayer([
      'Kỹ năng: ',
      'Py',
      'thon',
      ', ',
      'Manual',
      'Testing',
      ', PostgreSQL',
      ' và kiểm thử phần mềm',
    ])

    const summary = applyPdfTextLayerHighlights(layer, [
      'Python',
      'Manual Testing',
      'SQL',
      'kiểm thử',
    ])

    expect(summary.totalMatches).toBe(3)
    expect(summary.countsByTerm).toEqual({
      Python: 1,
      'Manual Testing': 1,
      SQL: 0, // Must NOT match inside "PostgreSQL"
      'kiểm thử': 1,
    })

    const marks = Array.from(layer.querySelectorAll('mark')).map(
      (m) => m.textContent,
    )
    expect(marks).toEqual(['Py', 'thon', 'Manual', 'Testing', 'kiểm thử'])
  })

  it('toggles active term focus class and clears marks cleanly', () => {
    const layer = buildLayer(['Experience with Test_Case and Docker'])

    applyPdfTextLayerHighlights(layer, ['Test Case', 'Docker'])
    const first = updateActivePdfHighlightTerm(layer, 'Docker')
    expect(first?.textContent).toBe('Docker')
    expect(first?.className).toContain('cv-pdf-mark-active')

    clearPdfTextLayerHighlights(layer)
    expect(layer.querySelectorAll('mark').length).toBe(0)
    expect(layer.textContent).toBe('Experience with Test_Case and Docker')
  })
})
