import { addDays, dateKey, startOfWeek } from './dateUtils.js'

/**
 * Calculates current streak, best streak, and week activity from completed sessions.
 *
 * @param {Array} sessions - All schedule sessions
 * @param {Array} completed - IDs of completed sessions
 * @returns {Object} { currentStreak, bestStreak, hasCompletedToday, weekDayStatus }
 */
export function calculateStreak(sessions = [], completed = []) {
  // Find all dates that have at least one completed study block (ignoring breaks)
  const completedSessions = sessions.filter(
    (s) => completed.includes(s.id) && s.kind !== 'break'
  )

  const activeDates = new Set(completedSessions.map((s) => s.date).filter(Boolean))

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayStr = dateKey(today)
  const yesterdayStr = dateKey(addDays(today, -1))

  let currentStreak = 0

  // If user completed a block today, count backwards from today.
  // If not today, but completed yesterday, streak is still active from yesterday!
  let checkDate = activeDates.has(todayStr)
    ? today
    : activeDates.has(yesterdayStr)
    ? addDays(today, -1)
    : null

  if (checkDate) {
    while (activeDates.has(dateKey(checkDate))) {
      currentStreak++
      checkDate = addDays(checkDate, -1)
    }
  }

  // Calculate best all-time streak
  const sortedDates = Array.from(activeDates).sort()
  let bestStreak = 0
  let running = 0
  let prevDate = null

  for (const dateStr of sortedDates) {
    const d = new Date(dateStr + 'T00:00:00')
    if (prevDate) {
      const diffDays = Math.round((d - prevDate) / (1000 * 60 * 60 * 24))
      if (diffDays === 1) {
        running++
      } else if (diffDays > 1) {
        running = 1
      }
    } else {
      running = 1
    }
    if (running > bestStreak) {
      bestStreak = running
    }
    prevDate = d
  }

  // Activity for the 7 days of the current week (Monday to Sunday)
  const monday = startOfWeek(today)
  const weekDayStatus = Array.from({ length: 7 }, (_, i) => {
    const dayDate = addDays(monday, i)
    return activeDates.has(dateKey(dayDate))
  })

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    hasCompletedToday: activeDates.has(todayStr),
    weekDayStatus,
  }
}
