import { useMemo, useState } from 'react'
import ScheduleCalendar from '../schedule/components/ScheduleCalendar.jsx'
import { WidgetGrid, WidgetPicker } from './widgets/OverviewWidgets.jsx'
import { useOverviewWidgets } from '../../hooks/useOverviewWidgets.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { buildInsights } from '../../utils/insightsUtils.js'
import { calculateStreak } from '../../utils/streakUtils.js'
import { dateKey } from '../../utils/dateUtils.js'
import { printDocument, schedulePlanHtml } from '../../utils/printUtils.js'

export default function Overview({
  sessions, courses, completed, focusMinutes, completion,
  weekDates, weekOffset, setWeekOffset,
  onToggle, onRemove, onEdit, onMove, onAdd, onNavigate, today,
  upcomingTasks = [], overdueTasks = [],
  dailyGoalMinutes,
  tasks = [],
}) {
  const streak = calculateStreak(sessions, completed)

  // Widgets: nothing is shown here until the person adds it.
  const widgets = useOverviewWidgets()
  const [customizing, setCustomizing] = useState(false)
  const [editing, setEditing] = useState(false)
  // Insights-based widgets follow the range chosen on the Insights page.
  const [days] = usePersistentState('rhythm-insights-range', 30)
  const hasWidgets = (widgets?.ids.length || 0) > 0
  const data = useMemo(
    () => (hasWidgets ? buildInsights({ sessions, completed, courses, tasks, days, goal: dailyGoalMinutes }) : null),
    [hasWidgets, sessions, completed, courses, tasks, days, dailyGoalMinutes]
  )
  const widgetCtx = { sessions, completed, courses, tasks, focusMinutes, completion, weekDates, dailyGoalMinutes, data, days, streak, onNavigate }

  const hasDeadlines = overdueTasks.length > 0 || upcomingTasks.length > 0

  // Prints the week on screen: every block from Monday to Sunday, grouped by day.
  const printWeek = () => {
    const keys = new Set(weekDates.map(dateKey))
    const first = weekDates[0].toLocaleDateString('en', { month: 'short', day: 'numeric' })
    const last = weekDates[6].toLocaleDateString('en', { month: 'short', day: 'numeric' })
    printDocument(`Plan · ${first} – ${last}`, schedulePlanHtml(sessions.filter((s) => keys.has(s.date)), completed, courses, `Plan · ${first} – ${last}`))
  }

  return (
    <>
      {/* ── Hero ── */}
      <section className="page-heading hero">
        <div>
          {today && <p className="hero-eyebrow">{today}</p>}
          <h1>Overview</h1>
          <p>Plan ahead, then reshape the week when real life changes.</p>
        </div>
        <div className="hero-actions">
          {hasWidgets && !customizing && (
            <button
              type="button"
              className={`secondary-btn ow-edit-btn ${editing ? 'is-on' : ''}`}
              aria-pressed={editing}
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? 'Done arranging' : 'Arrange'}
            </button>
          )}
          <button
            type="button"
            className="secondary-btn ow-edit-btn"
            aria-expanded={customizing}
            onClick={() => { setCustomizing((v) => !v); setEditing(false) }}
          >
            {customizing ? 'Close' : hasWidgets ? 'Widgets' : '+ Add widgets'}
          </button>
        </div>
      </section>

      {customizing && <WidgetPicker onClose={() => setCustomizing(false)} />}

      {/* ── Widgets the person chose (empty by default) ── */}
      <WidgetGrid ctx={widgetCtx} editing={editing} />

      {/* ── Deadlines callout ── */}
      {hasDeadlines && (
        <section className="deadline-callout">
          {overdueTasks.length > 0 && (
            <div className="deadline-overdue">
              <span>{overdueTasks.length} overdue</span>
              <ul>
                {overdueTasks.slice(0, 3).map((t) => (
                  <li key={t.id}>{t.title} <span className="deadline-date">· {t.dueDate}</span></li>
                ))}
              </ul>
            </div>
          )}
          {upcomingTasks.length > 0 && (
            <div className="deadline-upcoming">
              <span>Due this week</span>
              <ul>
                {upcomingTasks.slice(0, 3).map((t) => (
                  <li key={t.id}>{t.title} <span className="deadline-date">· {t.dueDate}</span></li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* ── Weekly Calendar ── */}
      <section>
        <div className="week-head">
          <div>
            <h2>Weekly plan</h2>
            <p className="section-label">Drag a block to reschedule. Click to mark complete.</p>
          </div>
          <div className="week-head-right">
            <div className="week-controls">
              <button onClick={() => setWeekOffset(weekOffset - 1)}>‹</button>
              <button onClick={() => setWeekOffset(0)}>Today</button>
              <button onClick={() => setWeekOffset(weekOffset + 1)}>›</button>
            </div>
            <button type="button" className="secondary-btn print-plan-btn" onClick={printWeek} title="Print this week's plan">
              Print plan
            </button>
            <button className="add-btn add-block-btn" onClick={() => onAdd()}>
              + New block
            </button>
          </div>
        </div>
        <ScheduleCalendar
          sessions={sessions}
          dates={weekDates}
          completed={completed}
          onToggle={onToggle}
          onRemove={onRemove}
          onEdit={onEdit}
          onMove={onMove}
          courses={courses}
        />
      </section>
    </>
  )
}
