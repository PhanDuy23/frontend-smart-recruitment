import { useEffect, useRef, useState } from 'react'

export const activities = {
  analysis: 'Phân tích',
  investigate: 'Điều tra bằng AI',
}
export type Activity = keyof typeof activities
export type SessionChoice = {
  id: string
  title: string
  jd: string
  opened?: string
}
const paths = {
  analysis: 'M4 16V8m6 8V4m6 12v-6M2 20h19',
  investigate:
    'm12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2.1-5.8L4 11l5.9-2.2L12 3Zm7 12 .9 2.1 2.1.9-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z',
  scope: 'M3 7h7l2 2h9v11H3zM5 7V4h7l2 2h5v3',
  refresh:
    'M20 5v5h-5M4 19v-5h5M5.5 8A7.5 7.5 0 0 1 19 7.5L20 10M4 14l1 2.5A7.5 7.5 0 0 0 18.5 16',
  arrow: 'M5 12h14m-5-5 5 5-5 5',
}
export function PiIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}

export function choiceNames(options: SessionChoice[]) {
  const names = new Map<string, string>()
  for (const s of options) {
    const date = s.opened ? new Date(s.opened).toLocaleDateString('vi-VN') : ''
    names.set(s.id, date ? s.title + ' · ' + date : s.title)
  }
  const seen = new Map<string, number>()
  for (const name of names.values()) seen.set(name, (seen.get(name) ?? 0) + 1)
  for (const [id, name] of names)
    if (seen.get(name)! > 1) names.set(id, name + ' · ' + id.slice(0, 8))
  return names
}

export function ScopePicker({
  options,
  names,
  scope,
  onApply,
  onClose,
}: {
  options: SessionChoice[]
  names: Map<string, string>
  scope: string[]
  onApply: (ids: string[]) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(scope)
  const [search, setSearch] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
  }, [])
  const results = options.filter((s) =>
    names
      .get(s.id)
      ?.toLocaleLowerCase('vi')
      .includes(search.trim().toLocaleLowerCase('vi')),
  )
  return (
    <section
      id="pi-picker"
      aria-label="Chọn phạm vi phiên"
      className="pi-picker"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
      }}
    >
      <label>
        Tìm phiên tuyển dụng
        <input
          ref={input}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo vị trí hoặc ngày mở"
        />
      </label>
      <div className="pi-checklist">
        {results.map((s) => (
          <label key={s.id}>
            <input
              type="checkbox"
              checked={draft.includes(s.id)}
              onChange={(e) =>
                setDraft(
                  e.target.checked
                    ? [...draft, s.id]
                    : draft.filter((id) => id !== s.id),
                )
              }
            />
            {names.get(s.id)}
          </label>
        ))}
        {!results.length && <p>Không tìm thấy phiên phù hợp.</p>}
      </div>
      <footer>
        <span>
          {draft.length ? draft.length + ' phiên đã chọn' : 'Tất cả phiên'}
        </span>
        {draft.length > 0 && (
          <button onClick={() => setDraft([])}>Bỏ chọn</button>
        )}
        <button onClick={onClose}>Hủy</button>
        <button className="pi-primary" onClick={() => onApply(draft)}>
          Áp dụng phạm vi
        </button>
      </footer>
    </section>
  )
}
