import { addDays, dateKey } from './dateUtils.js'
import { normalizeSyllabus, topicsOf } from './syllabusUtils.js'
import { allTitles } from './chapterUtils.js'

/**
 * Builds the compact, privacy-conscious snapshot sent to the AI provider.
 * Only aggregates, course names, syllabus topics and task titles are included —
 * never session notes or anything typed in free text elsewhere.
 */
const hourBand = (time = '12:00') => {
  const h = Number(time.split(':')[0]) || 0
  if (h < 5) return 'after midnight'
  if (h < 12) return 'morning'
  if (h < 16) return 'midday'
  if (h < 21) return 'afternoon/evening'
  return 'night'
}

export function buildCoachContext({ data, sessions, completed, courses, tasks, streak, days }) {
  const done = new Set(completed)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayKey = dateKey(today)
  const startKey = dateKey(addDays(today, -(days - 1)))

  const study = sessions.filter((s) => s.kind !== 'break' && s.date)
  const recent = study.filter((s) => s.date >= startKey && s.date <= todayKey)

  // Planned vs completed by time of day — shows when plans actually survive.
  const bands = {}
  recent.forEach((s) => {
    const b = (bands[hourBand(s.time)] ||= { planned: 0, completed: 0 })
    b.planned += 1
    if (done.has(s.id)) b.completed += 1
  })

  // Last time each course was actually studied (for recall timing).
  const lastStudied = {}
  study.forEach((s) => {
    if (!done.has(s.id) || s.courseId === '' || s.courseId == null) return
    const key = String(s.courseId)
    if (!lastStudied[key] || s.date > lastStudied[key]) lastStudied[key] = s.date
  })

  const upcoming = study
    .filter((s) => s.date >= todayKey && s.date <= dateKey(addDays(today, 14)))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
    .slice(0, 20)
    .map((s) => ({ date: s.date, time: s.time, minutes: Number(s.length) || 0, title: s.title, courseId: s.courseId === '' || s.courseId == null ? null : s.courseId }))

  return {
    today: todayKey,
    weekday: today.toLocaleDateString('en', { weekday: 'long' }),
    windowDays: days,
    dailyGoalMinutes: data.goal,
    focusMinutes: data.focus,
    previousWindowFocusMinutes: data.prevFocus,
    changeVsPreviousPct: data.delta,
    plannedBlocks: data.planned,
    completedBlocks: data.completedCount,
    completionRatePct: data.completionRate,
    activeDays: data.activeDays,
    daysMetGoal: data.goalDays,
    avgSessionMinutes: data.avgSession,
    currentStreakDays: streak.currentStreak,
    bestStreakDays: streak.bestStreak,
    focusByTimeOfDayMinutes: Object.fromEntries(data.byPart.map((p) => [p.label, p.minutes])),
    avgFocusMinutesByWeekday: Object.fromEntries(data.byWeekday.map((d) => [d.label, d.minutes])),
    planVsDoneByTimeOfDay: bands,
    courses: courses.map((c) => {
      const items = Array.isArray(c.chapters) && c.chapters.length > 0
        ? allTitles(c.chapters)
            .map((t) => ({ text: String(t.text ?? ''), done: !!t.done }))
            .filter((t) => t.text.trim())
        : topicsOf(normalizeSyllabus(c.syllabus)) // legacy fallback
      const stats = data.byCourse.find((b) => String(b.id) === String(c.id))
      return {
        id: c.id,
        name: c.name,
        goal: c.goal,
        syllabusDone: items.filter((i) => i.done).map((i) => i.text),
        syllabusRemaining: items.filter((i) => !i.done).map((i) => i.text),
        minutesDoneInWindow: stats?.done || 0,
        minutesPlannedInWindow: stats?.planned || 0,
        lastStudiedOn: lastStudied[String(c.id)] || null,
      }
    }),
    tasks: {
      ...data.taskStats,
      open: tasks
        .filter((t) => !t.done)
        .slice(0, 10)
        .map((t) => ({ title: t.title, due: t.dueDate || null, priority: t.priority || 'medium' })),
    },
    upcomingBlocks: upcoming,
  }
}

export const COACH_SYSTEM = `You are a calm, practical learning coach inside a study-planner app.
You receive a JSON snapshot of the learner's recent behaviour. Find real patterns in it and suggest next steps.
Rules:
- Ground every point in the numbers given. Never invent data. If there is little data, say so and keep suggestions modest.
- Be specific and brief: one or two sentences per item. No filler, no moralising.
- Respect the learner's own goal (dailyGoalMinutes) and the times of day that actually work for them (planVsDoneByTimeOfDay, focusByTimeOfDayMinutes).
- "highlights" = what stands out in this period: real strengths, risks and trends (best day or time of day, goal consistency, change versus the previous window, neglected courses, overdue tasks). Tone is "good" for wins, "warn" for risks, "info" for neutral facts. At most 5, one sentence each, each backed by a number from the snapshot.
- "plan" = new study blocks to schedule in the next 14 days. Do not overlap upcomingBlocks. date is YYYY-MM-DD (today or later), time is 24h HH:MM, minutes is 10-240, courseId is one of the given course ids or null.
- "recalls" = short review sessions of material already studied (use syllabusDone and lastStudiedOn; space reviews out, e.g. 1, 3, 7, 14 days after last study). date is YYYY-MM-DD, minutes 10-45.
- "improvements" = habit or planning changes (e.g. shorter blocks, moving blocks to a stronger time of day, clearing overdue tasks).
Reply with ONLY a JSON object, no markdown, exactly this shape:
{"summary": string, "highlights": [{"tone": "good"|"warn"|"info", "text": string}], "plan": [{"title": string, "date": string, "time": string, "minutes": number, "courseId": number|null, "why": string}], "recalls": [{"topic": string, "date": string, "minutes": number, "courseId": number|null, "why": string}], "improvements": [{"text": string}]}
Limits: summary up to 2 sentences; at most 5 highlights, 4 plan items, 4 recalls, 4 improvements.`

const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const text = (v) => (typeof v === 'string' ? v.trim() : '')
const clampMin = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback
}

/** Pulls the JSON out of the reply (tolerates code fences) and sanity-checks it. */
export function parseCoachReply(raw, courses, todayKey) {
  let body = String(raw || '').trim()
  body = body.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const first = body.indexOf('{')
  const last = body.lastIndexOf('}')
  if (first === -1 || last === -1) throw new Error('The answer was not in the expected format.')
  const obj = JSON.parse(body.slice(first, last + 1))

  const courseByIdStr = new Map(courses.map((c) => [String(c.id), c.id]))
  const cid = (v) => (v != null && courseByIdStr.has(String(v)) ? courseByIdStr.get(String(v)) : null)
  const list = (v, max = 4) => (Array.isArray(v) ? v.slice(0, max) : [])

  return {
    summary: text(obj.summary),
    // `patterns` is the name older saved replies used for highlights.
    highlights: list(obj.highlights ?? obj.patterns, 5)
      .map((p) => ({ tone: ['good', 'warn', 'info'].includes(p?.tone) ? p.tone : 'info', text: text(p?.text) }))
      .filter((p) => p.text),
    plan: list(obj.plan)
      .map((p) => ({
        title: text(p?.title),
        date: isDate(p?.date) && p.date >= todayKey ? p.date : '',
        time: isTime(p?.time) ? p.time : '',
        minutes: clampMin(p?.minutes, 10, 240, 30),
        courseId: cid(p?.courseId),
        why: text(p?.why),
      }))
      .filter((p) => p.title && p.date && p.time),
    recalls: list(obj.recalls)
      .map((r) => ({
        topic: text(r?.topic),
        date: isDate(r?.date) && r.date >= todayKey ? r.date : '',
        minutes: clampMin(r?.minutes, 10, 45, 15),
        courseId: cid(r?.courseId),
        why: text(r?.why),
      }))
      .filter((r) => r.topic),
    improvements: list(obj.improvements).map((i) => ({ text: text(i?.text) })).filter((i) => i.text),
  }
}
