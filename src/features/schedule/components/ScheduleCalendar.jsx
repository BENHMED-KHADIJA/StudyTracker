import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays, dateKey, dayShort, formatDuration, pad } from '../../../utils/dateUtils.js'
import { usePersistentState } from '../../../hooks/usePersistentState.js'
import { customBlockColor } from '../../../utils/blockColor.js'

const HOUR_PX = 48          // height of one hour row
const SNAP_MIN = 15         // drag snaps to 15 minutes

// Map block "type" → colour token
const TYPE_COLOR = {
  quran:  { bg: 'var(--mint)',  fg: '#255a44', dot: '#2f6f55' },
  arabic: { bg: 'var(--lav)',   fg: '#4e3f7a', dot: '#7b6fa0' },
  design: { bg: 'var(--blush)', fg: '#7a3f33', dot: '#b35e4e' },
  focus:  { bg: '#fdf3d8',      fg: '#7a5c14', dot: '#d4a017' },
  break:  { bg: '#f0f0ea',      fg: '#7a7a6a', dot: '#aaa' },
}
/**
 * Day views. Two ways to slice the 24 hours — tick as many as you like and the
 * grid shows only those hours (everything starts at 00:00, after midnight).
 *   Day parts : After midnight · Morning · Midday · Afternoon
 *   8 / 8 / 8 : three 8-hour thirds of the day
 * Edit the numbers here to move the boundaries.
 */
const DAY_PARTS = [
  { id: 'after-midnight', label: 'After midnight', icon: 'moon',    from: 0,  to: 5  },
  { id: 'morning',        label: 'Morning',        icon: 'sunrise', from: 5,  to: 12 },
  { id: 'midday',         label: 'Midday',         icon: 'sun',     from: 12, to: 16 },
  { id: 'afternoon',      label: 'Afternoon',      icon: 'sunset',  from: 16, to: 24 },
]
const EIGHT_HOURS = [
  { id: 'eight-1', label: '00–08', from: 0,  to: 8  },
  { id: 'eight-2', label: '08–16', from: 8,  to: 16 },
  { id: 'eight-3', label: '16–24', from: 16, to: 24 },
]
const ALL_RANGES = [...DAY_PARTS, ...EIGHT_HOURS]

/* Thin line icons — one stroke weight, inherits the chip's colour */
const PART_ICON = {
  moon:    <path d="M13 9.4A5.6 5.6 0 1 1 6.6 3a4.4 4.4 0 0 0 6.4 6.4z" />,
  sunrise: <><path d="M2.5 12.5h11M4.6 12.5a3.4 3.4 0 0 1 6.8 0" /><path d="M8 3v3M6.6 4.4 8 3l1.4 1.4" /></>,
  sun:     <><circle cx="8" cy="8" r="2.8" /><path d="M8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1" /></>,
  sunset:  <><path d="M2.5 12.5h11M4.6 12.5a3.4 3.4 0 0 1 6.8 0" /><path d="M8 6V3M6.6 4.6 8 6l1.4-1.4" /></>,
}
function PartIcon({ name }) {
  return (
    <svg className="cal-range-icon" width="13" height="13" viewBox="0 0 16 16" fill="none"
      stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PART_ICON[name]}
    </svg>
  )
}

const DEFAULT_COLOR = { bg: '#f0f4f8', fg: '#3a4a5a', dot: '#7090b0' }

// A colour the person picked for this block wins over the course / type colour.
const getColor = (session) =>
  customBlockColor(session.color) || TYPE_COLOR[session.type] || TYPE_COLOR[session.kind] || DEFAULT_COLOR

const toMinutes = (time = '00:00') => {
  const [h, m] = time.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

const fromMinutes = (total) => `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`

export default function ScheduleCalendar({
  sessions, dates, completed, onToggle, onRemove, onEdit, onMove, courses = [],
}) {
  const [draggingId, setDraggingId] = useState(null)
  const [hoveredCol, setHoveredCol] = useState(null)
  const [tooltip, setTooltip] = useState(null) // { id, x, y }
  const [selected, setSelected] = usePersistentState('rhythm-cal-ranges', [])

  const todayKey = dateKey(new Date())
  const scrollRef = useRef(null)
  const todayHeadRef = useRef(null)

  // Every block split into per-day occurrences. A block that runs past midnight
  // (23:00 → 03:00) continues at 00:00 in the next day's column, so it shows ahead.
  const occurrences = useMemo(() => {
    const byDay = {}
    sessions.forEach((s) => {
      if (!s.date) return
      let remaining = Number(s.length) || 30
      let begin = toMinutes(s.time)
      for (let day = 0; remaining > 0 && day < 8; day += 1) {
        const used = Math.min(remaining, 1440 - begin)
        const key = day === 0 ? s.date : dateKey(addDays(new Date(`${s.date}T00:00:00`), day))
        ;(byDay[key] ||= []).push({ session: s, day, begin, finish: begin + used, more: remaining > used })
        remaining -= used
        begin = 0
      }
    })
    return byDay
  }, [sessions])

  const toggleRange = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  // Hours on screen: nothing ticked → the whole day from 00:00; otherwise the
  // union of the ticked ranges. Hidden hours are collapsed out of the grid.
  const visibleHours = useMemo(() => {
    const set = new Set()
    const active = ALL_RANGES.filter((r) => selected.includes(r.id))
    if (!active.length) for (let h = 0; h < 24; h += 1) set.add(h)
    active.forEach((r) => { for (let h = r.from; h < r.to; h += 1) set.add(h) })
    return [...set].sort((a, b) => a - b)
  }, [selected])

  // Contiguous runs of visible hours, e.g. [05–12] [16–24]
  const segments = useMemo(() => {
    const runs = []
    visibleHours.forEach((h, i) => {
      const last = runs[runs.length - 1]
      if (last && last.to === h) last.to = h + 1
      else runs.push({ from: h, to: h + 1, offset: i })
    })
    return runs
  }, [visibleHours])

  const totalHours = visibleHours.length
  const gridPx = totalHours * HOUR_PX
  const heightFromMins = (mins) => Math.max(26, (mins / 60) * HOUR_PX - 2)

  // minutes-of-day → pixel, or null when that moment is hidden
  const yFromMinutes = (m) => {
    const seg = segments.find((x) => m >= x.from * 60 && m < x.to * 60)
    return seg ? (seg.offset + (m - seg.from * 60) / 60) * HOUR_PX : null
  }

  // How many block parts this week touch each range (shown as a small badge)
  const countIn = (r) =>
    dates
      .flatMap((d) => occurrences[dateKey(d)] || [])
      .filter((o) => o.finish > r.from * 60 && o.begin < r.to * 60).length

  /* ─── Drop: convert pointer Y → snapped HH:MM and move the block ─── */
  const handleDrop = (e, date) => {
    e.preventDefault()
    if (draggingId === null) return
    const rect = e.currentTarget.getBoundingClientRect()
    const relY = Math.max(0, Math.min(gridPx - 1, e.clientY - rect.top))
    const row = Math.floor(relY / HOUR_PX)
    const rawMins = visibleHours[row] * 60 + ((relY - row * HOUR_PX) / HOUR_PX) * 60
    const snapped = Math.round(rawMins / SNAP_MIN) * SNAP_MIN
    const clamped = Math.max(0, Math.min(24 * 60 - SNAP_MIN, snapped))
    onMove(draggingId, dateKey(date), fromMinutes(clamped))
    setDraggingId(null)
    setHoveredCol(null)
  }

  // On narrow screens the 7 columns scroll sideways: bring today into view
  // (or the first day when viewing another week).
  const weekStart = dateKey(dates[0])
  useEffect(() => {
    const scroller = scrollRef.current
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return
    const head = todayHeadRef.current
    scroller.scrollLeft = head ? Math.max(0, head.offsetLeft - 60) : 0
  }, [weekStart])

  /* ─── Current-time indicator ─── */
  const now = new Date()
  const nowMins = now.getHours() * 60 + now.getMinutes()
  const nowPos = yFromMinutes(nowMins)

  return (
    <div className="cal-wrap">
      {/* ── Day view: parts of the day, or 8 / 8 / 8 — tick any number ── */}
      <div className="cal-ranges" role="toolbar" aria-label="Hours shown in the plan">
        <button
          type="button"
          className={`cal-range-chip ${selected.length === 0 ? 'active' : ''}`}
          aria-pressed={selected.length === 0}
          onClick={() => setSelected([])}
          title="Whole day, from 00:00"
        >
          All day
        </button>

        <span className="cal-range-group-label">Day</span>
        {DAY_PARTS.map((r) => (
          <button
            key={r.id}
            type="button"
            className={`cal-range-chip ${selected.includes(r.id) ? 'active' : ''}`}
            aria-pressed={selected.includes(r.id)}
            onClick={() => toggleRange(r.id)}
            title={`${pad(r.from)}:00 – ${pad(r.to % 24)}:00`}
          >
            <PartIcon name={r.icon} />
            {r.label}
            <span className="cal-range-count">{countIn(r) || ''}</span>
          </button>
        ))}

        <span className="cal-range-group-label">8/8/8</span>
        {EIGHT_HOURS.map((r) => (
          <button
            key={r.id}
            type="button"
            className={`cal-range-chip ${selected.includes(r.id) ? 'active' : ''}`}
            aria-pressed={selected.includes(r.id)}
            onClick={() => toggleRange(r.id)}
            title={`8 hours: ${pad(r.from)}:00 – ${pad(r.to % 24)}:00`}
          >
            {r.label}
            <span className="cal-range-count">{countIn(r) || ''}</span>
          </button>
        ))}
      </div>

      {/*
        One scroller (horizontal only, and only on narrow screens). The header
        row and time gutter live inside it, so everything stays aligned and the
        page itself is the only thing that scrolls vertically.
      */}
      <div className="cal-scroll" ref={scrollRef}>
        <div className="cal-inner">
          {/* ── Day header row ── */}
          <div className="cal-head">
            <div className="cal-gutter" />
            {dates.map((date) => {
              const key = dateKey(date)
              const isToday = key === todayKey
              const dayName = dayShort[(date.getDay() + 6) % 7]
              const daySessions = sessions.filter((s) => s.date === key && s.kind !== 'break')
              const doneCount = daySessions.filter((s) => completed.includes(s.id)).length

              return (
                <div key={key} ref={isToday ? todayHeadRef : null} className={`cal-day-head ${isToday ? 'is-today' : ''}`}>
                  <span className="cal-day-name">{dayName}</span>
                  <span className="cal-day-num">{pad(date.getDate())}</span>
                  {daySessions.length > 0 && (
                    <span className="cal-day-pill" title={`${doneCount}/${daySessions.length} done`}>
                      {doneCount}/{daySessions.length}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {/* ── Grid ── */}
          <div className="cal-grid">
            {/* Time gutter */}
            <div className="cal-time-col" style={{ height: gridPx }}>
              {visibleHours.map((h) => (
                <div key={h} className="cal-hour-label" style={{ height: HOUR_PX }}>
                  {pad(h)}:00
                </div>
              ))}
            </div>

            {/* Day columns */}
            {dates.map((date) => {
              const key = dateKey(date)
              const isToday = key === todayKey
              const dayOccurrences = occurrences[key] || []

              return (
                <div
                  key={key}
                  className={`cal-col ${isToday ? 'is-today-col' : ''} ${hoveredCol === key ? 'is-drop-target' : ''}`}
                  style={{ height: gridPx }}
                  onDragOver={(e) => { e.preventDefault(); setHoveredCol(key) }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) setHoveredCol(null)
                  }}
                  onDrop={(e) => handleDrop(e, date)}
                >
                  {visibleHours.map((h, i) => (
                    <div key={h} className="cal-hour-line" style={{ top: i * HOUR_PX }} />
                  ))}
                  {/* Marks where hidden hours were collapsed */}
                  {segments.slice(1).map((seg) => (
                    <div key={`gap-${seg.from}`} className="cal-gap-line" style={{ top: seg.offset * HOUR_PX }} />
                  ))}

                  {isToday && nowPos !== null && (
                    <div className="cal-now-line" style={{ top: nowPos }}>
                      <span className="cal-now-dot" />
                    </div>
                  )}

                  {dayOccurrences.map((occ) => {
                    const session = occ.session
                    const isDone = completed.includes(session.id)
                    const isBreak = session.kind === 'break'
                    const color = getColor(session)
                    const beginMin = occ.begin
                    const finishMin = occ.finish
                    const isCont = occ.day > 0 // carried over from the previous day
                    const endLabel = fromMinutes(toMinutes(session.time) + (Number(session.length) || 30))
                    // One piece per visible stretch the block overlaps; hidden hours are skipped
                    const pieces = segments
                      .map((seg, si) => {
                        const from = Math.max(beginMin, seg.from * 60)
                        const to = Math.min(finishMin, seg.to * 60)
                        if (to <= from) return null
                        return {
                          si,
                          top: (seg.offset + (from - seg.from * 60) / 60) * HOUR_PX,
                          height: heightFromMins(to - from),
                        }
                      })
                      .filter(Boolean)
                    if (!pieces.length) return null
                    const linkedCourse = courses.find((c) => session.courseId !== '' && session.courseId != null && String(c.id) === String(session.courseId))

                    return pieces.map((piece, pi) => (
                      <div
                        key={`${session.id}-${occ.day}-${piece.si}`}
                        className={`cal-block ${isDone ? 'cal-block-done' : ''} ${isBreak ? 'cal-block-break' : ''} ${draggingId === session.id ? 'is-dragging' : ''} ${pi > 0 ? 'is-continued' : ''} ${isCont ? 'is-cont-in' : ''} ${occ.more ? 'is-cont-out' : ''}`}
                        style={{ top: piece.top, height: piece.height, '--bg': color.bg, '--fg': color.fg, '--dot': color.dot }}
                        draggable={!isCont} /* move a multi-day block from its first part */
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move'
                          e.dataTransfer.setData('text/plain', String(session.id)) // required by Firefox
                          setTooltip(null)
                          setDraggingId(session.id)
                        }}
                        onDragEnd={() => { setDraggingId(null); setHoveredCol(null) }}
                        onMouseEnter={(e) => draggingId === null && setTooltip({ id: session.id, x: e.clientX, y: e.clientY })}
                        onMouseMove={(e) => tooltip && setTooltip({ id: session.id, x: e.clientX, y: e.clientY })}
                        onMouseLeave={() => setTooltip(null)}
                      >
                        <span className="cal-block-bar" />

                        <button
                          type="button"
                          className="cal-block-main"
                          onClick={() => onToggle(session.id)}
                          title={isDone ? 'Mark incomplete' : 'Mark complete'}
                        >
                          {isDone ? (
                            <>
                              <b className="cal-block-title done-label">✓ Done</b>
                              {piece.height >= 44 && <span className="cal-block-sub">{session.title}</span>}
                            </>
                          ) : (
                            <>
                              <b className="cal-block-title">{session.title}</b>
                              {piece.height >= 44 && (
                                <span className="cal-block-sub">
                                  {isCont
                                    ? `↤ until ${endLabel}`
                                    : `${session.time}${occ.more ? ' → next day' : ''} · ${formatDuration(session.length)}`}
                                  {linkedCourse && ` · ${linkedCourse.icon}`}
                                </span>
                              )}
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          className="cal-block-edit"
                          onClick={() => onEdit(session)}
                          aria-label={`Edit ${session.title}`}
                          title="Edit block"
                        >
                          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                            <path d="M8.5 1.5l2 2L4 10H2V8L8.5 1.5z" />
                          </svg>
                        </button>

                        <button
                          type="button"
                          className="cal-block-remove"
                          onClick={() => onRemove(session.id)}
                          aria-label={`Remove ${session.title}`}
                          title="Remove"
                        >×</button>
                      </div>
                    ))
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* ── Hover tooltip ── */}
      {tooltip && (() => {
        const s = sessions.find((x) => x.id === tooltip.id)
        if (!s) return null
        const course = courses.find((c) => s.courseId !== '' && s.courseId != null && String(c.id) === String(s.courseId))
        const end = fromMinutes(toMinutes(s.time) + (Number(s.length) || 0))
        const spill = Math.floor((toMinutes(s.time) + (Number(s.length) || 0)) / 1440)
        // keep the tooltip inside the viewport
        const left = Math.min(tooltip.x + 14, window.innerWidth - 236)
        return (
          <div className="cal-tooltip" style={{ left, top: tooltip.y + 14 }}>
            <strong>{s.title}</strong>
            <span>{s.time} – {end}{spill > 0 ? ` (+${spill}d)` : ''} · {formatDuration(s.length)}</span>
            {course && <span>{course.icon} {course.name}</span>}
            {s.notes && <span className="cal-tooltip-notes">{s.notes}</span>}
          </div>
        )
      })()}
    </div>
  )
}
