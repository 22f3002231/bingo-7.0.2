export function formatDate(isoDate: string, long = false): string {
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  if (!long) return `${parts[2]}-${parts[1]}-${parts[0]}`
  const date = new Date(`${isoDate}T00:00:00`)
  if (Number.isNaN(date.getTime())) return isoDate
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(date)
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return 'Not checked yet'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Not checked yet'
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short'
  }).format(date)
}

export function formatClock(date: Date): string {
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
}

export function formatInr(amount: number): string {
  return `₹${new Intl.NumberFormat('en-IN').format(amount)}`
}

export function toLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDaysIso(isoOrDate: string | Date, days: number): string {
  const date = typeof isoOrDate === 'string' ? new Date(`${isoOrDate}T00:00:00`) : new Date(isoOrDate)
  date.setDate(date.getDate() + days)
  return toLocalIsoDate(date)
}

export function relativeDate(isoDate: string): string {
  const today = toLocalIsoDate()
  if (isoDate === today) return 'Today'
  if (isoDate === addDaysIso(today, 1)) return 'Tomorrow'
  return formatDate(isoDate, true)
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}
