const DEFAULT_LOCALE = 'zh-CN'

const dateFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

const dateOnlyFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const monthDayFormatter = new Intl.DateTimeFormat(DEFAULT_LOCALE, {
  month: '2-digit',
  day: '2-digit',
})

const relativeFormatter = new Intl.RelativeTimeFormat(DEFAULT_LOCALE, {
  numeric: 'auto',
})

const DAY_IN_MS = 86400000

const toEpochMilliseconds = (value: string | number | Date): number => {
  if (value instanceof Date) {
    return value.getTime()
  }

  const normalizeNumeric = (input: number): number => {
    if (!Number.isFinite(input)) {
      return Date.now()
    }
    const absolute = Math.abs(input)
    return absolute < 1e12 ? input * 1000 : input
  }

  if (typeof value === 'number') {
    return normalizeNumeric(value)
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) {
      return Date.now()
    }
    const numeric = Number(trimmed)
    if (!Number.isNaN(numeric)) {
      return normalizeNumeric(numeric)
    }
    const parsed = Date.parse(trimmed)
    if (!Number.isNaN(parsed)) {
      return parsed
    }
    return Date.now()
  }

  return Date.now()
}

const ensureDate = (value: string | number | Date): Date => {
  const timestamp = toEpochMilliseconds(value)
  const result = new Date(timestamp)
  return Number.isNaN(result.getTime()) ? new Date(Date.now()) : result
}

const startOfDay = (value: string | number | Date): number => {
  const date = ensureDate(value)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

export const formatDateTime = (
  value: string | number | Date,
  options?: Intl.DateTimeFormatOptions,
): string => {
  const formatter = options ? new Intl.DateTimeFormat(DEFAULT_LOCALE, options) : dateFormatter
  return formatter.format(ensureDate(value))
}

export const formatDate = (value: string | number | Date): string => {
  return dateOnlyFormatter.format(ensureDate(value))
}

export const formatRelativeTime = (value: string | number | Date): string => {
  const now = Date.now()
  const target = ensureDate(value).getTime()
  const diff = target - now

  const seconds = Math.round(diff / 1000)
  const minutes = Math.round(diff / 60000)
  const hours = Math.round(diff / 3600000)
  const days = Math.round(diff / DAY_IN_MS)
  const weeks = Math.round(diff / (DAY_IN_MS * 7))
  const months = Math.round(diff / (DAY_IN_MS * 30))
  const years = Math.round(diff / (DAY_IN_MS * 365))

  if (Math.abs(seconds) < 45) return relativeFormatter.format(seconds, 'second')
  if (Math.abs(minutes) < 45) return relativeFormatter.format(minutes, 'minute')
  if (Math.abs(hours) < 36) return relativeFormatter.format(hours, 'hour')
  if (Math.abs(days) < 30) return relativeFormatter.format(days, 'day')
  if (Math.abs(weeks) < 4) return relativeFormatter.format(weeks, 'week')
  if (Math.abs(months) < 18) return relativeFormatter.format(months, 'month')
  return relativeFormatter.format(years, 'year')
}

export const isToday = (value: string | number | Date): boolean => {
  return startOfDay(value) === startOfDay(Date.now())
}

export const isYesterday = (value: string | number | Date): boolean => {
  return startOfDay(Date.now()) - startOfDay(value) === DAY_IN_MS
}

export const getDateGroupLabel = (value: string | number | Date): string => {
  if (isToday(value)) return '今天'
  if (isYesterday(value)) return '昨天'

  const target = ensureDate(value)
  const now = new Date()
  if (target.getFullYear() === now.getFullYear()) {
    return monthDayFormatter.format(target)
  }
  return dateOnlyFormatter.format(target)
}

export const compareByUpdatedTimeDesc = <T extends { last_active: string }>(
  a: T,
  b: T,
): number => {
  return new Date(b.last_active).getTime() - new Date(a.last_active).getTime()
}
