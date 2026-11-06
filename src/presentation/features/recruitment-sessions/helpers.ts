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

