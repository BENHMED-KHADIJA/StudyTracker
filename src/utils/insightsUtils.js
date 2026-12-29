import { addDays, dateKey } from './dateUtils.js'

export const RANGES = [
  { id: 7, label: '7 days' },
  { id: 30, label: '30 days' },
  { id: 90, label: '90 days' },
]

export const PARTS = [
  { id: 'morning', label: 'Morning', hint: '05–12', from: 5, to: 12 },
  { id: 'afternoon', label: 'Afternoon', hint: '12–17', from: 12, to: 17 },
  { id: 'evening', label: 'Evening', hint: '17–21', from: 17, to: 21 },
  { id: 'night', label: 'Night', hint: '21–05', from: 21, to: 29 }, // wraps past midnight
]

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const mins = (s) => Number(s.length) || 0
const parseKey = (key) => new Date(`${key}T00:00:00`)
const weekdayIndex = (date) => (date.getDay() + 6) % 7

export const formatMinutes = (m) => {
  const total = Math.round(m)
  const h = Math.floor(total / 60)
  const r = total % 60
  if (h === 0) return `${r}m`
  return r === 0 ? `${h}h` : `${h}h ${r}m`
}

function partOfDay(time = '12:00') {
  let hour = Number(time.split(':')[0]) || 0
  if (hour < 5) hour += 24
  return PARTS.find((p) => hour >= p.from && hour < p.to) || PARTS[3]
}

/**
 * Derive everything the Insights page shows from raw sessions / tasks.
 * `days` is the length of the window that ends today.
 */
export function buildInsights({ sessions = [], completed = [], courses = [], tasks = [], days = 30, goal = 60 }) {
  const done = new Set(completed)
  const study = sessions.filter((s) => s.kind !== 'break' && s.date)

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayKey = dateKey(today)

  const keys = Array.from({ length: days }, (_, i) => dateKey(addDays(today, -(days - 1 - i))))
  const keySet = new Set(keys)
  const prevKeySet = new Set(Array.from({ length: days }, (_, i) => dateKey(addDays(today, -(days + i)))))

  const inRange = study.filter((s) => keySet.has(s.date))
  const inPrev = study.filter((s) => prevKeySet.has(s.date))
  const doneRange = inRange.filter((s) => done.has(s.id))
  const donePrev = inPrev.filter((s) => done.has(s.id))

  // ── Totals ──
  const focus = doneRange.reduce((t, s) => t + mins(s), 0)
  const prevFocus = donePrev.reduce((t, s) => t + mins(s), 0)
  const delta = prevFocus > 0 ? Math.round(((focus - prevFocus) / prevFocus) * 100) : null

  const planned = inRange.length
  const completedCount = doneRange.length
  const completionRate = planned ? Math.round((completedCount / planned) * 100) : 0

  const minutesByDay = {}
  const plannedByDay = {}
  inRange.forEach((s) => {
    plannedByDay[s.date] = (plannedByDay[s.date] || 0) + mins(s)
    if (done.has(s.id)) minutesByDay[s.date] = (minutesByDay[s.date] || 0) + mins(s)
  })

  const activeDays = keys.filter((k) => (minutesByDay[k] || 0) > 0).length
  const goalDays = keys.filter((k) => (minutesByDay[k] || 0) >= goal).length
  const avgPerActiveDay = activeDays ? Math.round(focus / activeDays) : 0
  const avgSession = completedCount ? Math.round(focus / completedCount) : 0

  // ── Daily (≤30 days) or weekly (90 days) bars ──
  const daily = keys.map((key) => {
    const date = parseKey(key)
    return {
      key,
      date,
      done: minutesByDay[key] || 0,
      planned: plannedByDay[key] || 0,
      isToday: key === todayKey,
    }
  })
  let bars
  let barUnit = 'day'
  if (days > 30) {
    barUnit = 'week'
    bars = []
    for (let end = daily.length; end > 0; end -= 7) {
      const chunk = daily.slice(Math.max(0, end - 7), end)
      bars.unshift({
        key: chunk[0].key,
        date: chunk[0].date,
        done: chunk.reduce((t, d) => t + d.done, 0),
        planned: chunk.reduce((t, d) => t + d.planned, 0),
        isToday: chunk.some((d) => d.isToday),
      })
    }
  } else {
    bars = daily
  }

  // ── By course ──
  const courseMap = new Map()
  const bucket = (id) => {
    const matched = id === '' || id == null ? null : courses.find((c) => String(c.id) === String(id))
    const key = matched ? matched.id : 'none'
    if (!courseMap.has(key)) {
      courseMap.set(key, { id: key, course: matched || undefined, name: matched ? matched.name : 'No course', done: 0, planned: 0 })
    }
    return courseMap.get(key)
  }
  inRange.forEach((s) => {
    const b = bucket(s.courseId)
    b.planned += mins(s)
    if (done.has(s.id)) b.done += mins(s)
  })
  courses.forEach((c) => bucket(c.id)) // courses with no activity still listed
  const byCourse = [...courseMap.values()]
    .filter((b) => b.id !== 'none' || b.planned > 0)
    .sort((a, b) => b.done - a.done || b.planned - a.planned)

  // ── Time of day + weekday rhythm ──
  const partTotals = Object.fromEntries(PARTS.map((p) => [p.id, 0]))
  const weekdayTotals = Array(7).fill(0)
  const weekdayCounts = Array(7).fill(0)
  keys.forEach((k) => { weekdayCounts[weekdayIndex(parseKey(k))] += 1 })
  doneRange.forEach((s) => {
    partTotals[partOfDay(s.time).id] += mins(s)
    weekdayTotals[weekdayIndex(parseKey(s.date))] += mins(s)
  })
  const byPart = PARTS.map((p) => ({ ...p, minutes: partTotals[p.id] }))
  const byWeekday = WEEKDAYS.map((label, i) => ({
    label,
    minutes: weekdayCounts[i] ? Math.round(weekdayTotals[i] / weekdayCounts[i]) : 0,
  }))

  // ── Tasks (not range-bound) ──
  const open = tasks.filter((t) => !t.done)
  const overdue = open.filter((t) => t.dueDate && parseKey(t.dueDate) < today)
  const dueSoon = open.filter((t) => {
    if (!t.dueDate) return false
    const diff = (parseKey(t.dueDate) - today) / 86400000
    return diff >= 0 && diff <= 7
  })
  const taskStats = {
    total: tasks.length,
    done: tasks.length - open.length,
    open: open.length,
    overdue: overdue.length,
    dueSoon: dueSoon.length,
    rate: tasks.length ? Math.round(((tasks.length - open.length) / tasks.length) * 100) : 0,
    priority: {
      high: open.filter((t) => t.priority === 'high').length,
      medium: open.filter((t) => (t.priority || 'medium') === 'medium').length,
      low: open.filter((t) => t.priority === 'low').length,
    },
  }

  return {
    days, goal, barUnit, bars,
    focus, prevFocus, delta, planned, completedCount, completionRate,
    activeDays, goalDays, avgPerActiveDay, avgSession,
    byCourse, byPart, byWeekday, taskStats,
    hasData: completedCount > 0,
  }
}
