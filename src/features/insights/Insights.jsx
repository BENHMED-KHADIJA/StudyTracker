import { useMemo, useState } from 'react'
import PageHeading from '../../components/common/PageHeading.jsx'
import BackupCard from './components/BackupCard.jsx'
import HeatmapCard from './components/HeatmapCard.jsx'
import StreakCard from './components/StreakCard.jsx'
import KpiTile from './components/KpiTile.jsx'
import FocusChart from './components/FocusChart.jsx'
import CourseBreakdown from './components/CourseBreakdown.jsx'
import TasksCard from './components/TasksCard.jsx'
import RhythmCard from './components/RhythmCard.jsx'
import { RANGES, buildInsights, formatMinutes } from '../../utils/insightsUtils.js'
import { calculateStreak } from '../../utils/streakUtils.js'
import { usePersistentState } from '../../hooks/usePersistentState.js'

export default function Insights({
  sessions,
  completed,
  courses = [],
  tasks = [],
  dailyGoalMinutes = 60,
  backupMode,
  setBackupMode,
  onBackup,
  message,
  configured,
}) {
  const [days, setDays] = usePersistentState('rhythm-insights-range', 30)

  const data = useMemo(
    () => buildInsights({ sessions, completed, courses, tasks, days, goal: dailyGoalMinutes }),
    [sessions, completed, courses, tasks, days, dailyGoalMinutes]
  )
  const streak = calculateStreak(sessions, completed)

  const handleExportCSV = () => {
    const courseName = (id) => courses.find((c) => id !== '' && id != null && String(c.id) === String(id))?.name || ''
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = [
      ['Date', 'Time', 'Title', 'Type', 'Duration (min)', 'Status', 'Course'],
      ...[...sessions]
        .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
        .map((s) => [
          s.date, s.time, esc(s.title), s.kind || 'study', s.length,
          completed.includes(s.id) ? 'completed' : 'pending', esc(courseName(s.courseId)),
        ]),
    ]
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rhythm-sessions-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageHeading
        title="Insights"
        description="A view of how your learning rhythm is taking shape. Use the + on any card to show it on your Overview."
      />

      {/* Toolbar: range + export */}
      <div className="ins-toolbar">
        <div className="ins-range" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              className={days === r.id ? 'active' : ''}
              aria-pressed={days === r.id}
              onClick={() => setDays(r.id)}
            >
              Last {r.label}
            </button>
          ))}
        </div>
        <button className="secondary-btn" onClick={handleExportCSV}>↓ Export CSV</button>
      </div>

      {/* KPIs */}
      <section className="ins-kpis" aria-label="Key numbers">
        <KpiTile
          label="Focus time"
          value={formatMinutes(data.focus)}
          delta={data.delta ?? undefined}
          footnote={data.delta === null ? `last ${days} days` : `vs previous ${days} days`}
          widgetId="kpi-focus"
        />
        <KpiTile
          label="Completion rate"
          value={`${data.completionRate}%`}
          footnote={`${data.completedCount} of ${data.planned} planned blocks`}
          widgetId="kpi-completion"
        >
          <div className="ins-mini-track tall"><i style={{ width: `${data.completionRate}%` }} /></div>
        </KpiTile>
        <KpiTile
          label="Active days"
          value={`${data.activeDays}/${days}`}
          footnote={`${data.goalDays} day${data.goalDays === 1 ? '' : 's'} met the ${dailyGoalMinutes} min goal`}
          widgetId="kpi-active-days"
        />
        <KpiTile
          label="Average session"
          value={data.avgSession ? `${data.avgSession} min` : '—'}
          footnote={data.avgPerActiveDay ? `${formatMinutes(data.avgPerActiveDay)} per active day` : 'no completed blocks yet'}
          widgetId="kpi-avg-session"
        />
      </section>

      <div className="ins-grid">
        <FocusChart data={data} goal={dailyGoalMinutes} />
        <div className="ins-streak-slot">
          <StreakCard currentStreak={streak.currentStreak} weekDayStatus={streak.weekDayStatus} widgetId="streak-card" />
          <p className="ins-streak-best">Best streak: <b>{streak.bestStreak} {streak.bestStreak === 1 ? 'day' : 'days'}</b></p>
        </div>

        <CourseBreakdown data={data} />
        <TasksCard stats={data.taskStats} />

        <RhythmCard data={data} />
        <HeatmapCard sessions={sessions} completed={completed} />
      </div>

      <BackupCard
        configured={configured}
        backupMode={backupMode}
        setBackupMode={setBackupMode}
        onBackup={onBackup}
        message={message}
      />
    </>
  )
}
