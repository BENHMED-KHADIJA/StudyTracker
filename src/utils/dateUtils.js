export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const dayShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/**
 * Left-pads a number with leading zeros to 2 digits.
 */
export const pad = (number) => String(number).padStart(2, '0')

/**
 * Returns a YYYY-MM-DD formatted date string.
 */
export const dateKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/**
 * Returns the Date representing Monday at 00:00:00 of the week containing the given date.
 */
export const startOfWeek = (date = new Date()) => {
  const start = new Date(date)
  start.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  start.setHours(0, 0, 0, 0)
  return start
}

/**
 * Adds an offset in days to a given Date object.
 */
export const addDays = (date, days) => {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/**
 * Converts a calendar vertical pixel position into an HH:MM time string (snapped to 15-min intervals).
 */
export const timeFromPosition = (position) => {
  const raw = Math.round(((position / 720) * 24 * 60) / 15) * 15
  const minutes = Math.max(0, Math.min(1440 - 15, raw))
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/**
 * Converts an HH:MM time string into a vertical pixel offset for calendar placement.
 */
export const positionFromTime = (time) => {
  const [hours, minutes] = time.split(':').map(Number)
  return Math.max(4, Math.min(695, ((hours * 60 + minutes) / 1440) * 720))
}

/**
 * "HH:MM" → minutes since midnight.
 */
export const timeToMinutes = (time = '00:00') => {
  const [h, m] = String(time).split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/**
 * Minutes → "HH:MM" (wraps past midnight).
 */
export const minutesToTime = (total) => {
  const t = ((Math.round(total) % 1440) + 1440) % 1440
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`
}

/**
 * Formats a duration in minutes the compact way: 45m, 1h, 1.5h, 4.5h, 1h 10m.
 */
export const formatDuration = (mins) => {
  const total = Math.round(Number(mins) || 0)
  if (total <= 0) return '0m'
  if (total < 60) return `${total}m`
  const hours = total / 60
  const rounded = Math.round(hours * 100) / 100
  // Clean decimals (1h, 1.25h, 1.5h, 4.5h …) read best as hours
  if (Math.abs(rounded * 60 - total) < 0.01) return `${rounded}h`
  return `${Math.floor(total / 60)}h ${total % 60}m`
}

/**
 * Parses what a person types into minutes. Returns null when it can't be read.
 *   "90" / "90m" / "90 min"  → 90      (a bare whole number is minutes)
 *   "1.5h" / "1.5 hrs"       → 90
 *   "4.5"                    → 270     (a bare decimal can only mean hours)
 *   "1h30" / "1h 30m"/"1:30" → 90
 */
export const parseDuration = (text) => {
  const s = String(text ?? '').trim().toLowerCase().replace(',', '.')
  if (!s) return null

  let m = s.match(/^(\d+):(\d{1,2})$/)                       // 1:30
  if (m) return Number(m[1]) * 60 + Number(m[2])

  m = s.match(/^(\d+(?:\.\d+)?)\s*h(?:rs?|ours?)?\s*(?:(\d+)\s*(?:m(?:ins?)?)?)?$/) // 1.5h · 1h30 · 1h 30m
  if (m) return Math.round(Number(m[1]) * 60 + Number(m[2] || 0))

  m = s.match(/^(\d+(?:\.\d+)?)\s*m(?:ins?|inutes?)?$/)      // 90m
  if (m) return Math.round(Number(m[1]))

  m = s.match(/^\d+$/)                                       // 90
  if (m) return Number(s)

  m = s.match(/^\d*\.\d+$/)                                  // 4.5
  if (m) return Math.round(Number(s) * 60)

  return null
}

/**
 * YYYY-MM-DD shifted by a number of days.
 */
export const shiftDateKey = (key, days) => dateKey(addDays(new Date(`${key}T00:00:00`), days))

/**
 * Whole days from one YYYY-MM-DD to another (negative when `to` is earlier).
 */
export const dayDiff = (fromKey, toKey) =>
  Math.round((new Date(`${toKey}T00:00:00`) - new Date(`${fromKey}T00:00:00`)) / 86400000)

/**
 * How many midnights a block crosses: 23:00 + 4h → 1, 09:00 + 2h → 0.
 */
export const daysSpanned = (time, lengthMins) =>
  Math.floor(((Number(timeToMinutes(time)) || 0) + (Number(lengthMins) || 0)) / 1440)

export const MAX_BLOCK_MINUTES = 7 * 1440
