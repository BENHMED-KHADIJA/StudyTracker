import Stat from '../../../components/common/Stat.jsx'
import KpiTile from '../../insights/components/KpiTile.jsx'
import FocusChart from '../../insights/components/FocusChart.jsx'
import StreakCard from '../../insights/components/StreakCard.jsx'
import CourseBreakdown from '../../insights/components/CourseBreakdown.jsx'
import TasksCard from '../../insights/components/TasksCard.jsx'
import RhythmCard from '../../insights/components/RhythmCard.jsx'
import HeatmapCard from '../../insights/components/HeatmapCard.jsx'
import SyllabusProgress from '../components/SyllabusProgress.jsx'
import CoursesSnapshot from '../components/CoursesSnapshot.jsx'
import { formatMinutes } from '../../../utils/insightsUtils.js'
import { dateKey } from '../../../utils/dateUtils.js'

/**
 * Everything that can be added to the Overview page.
 *
 *   id      stable key saved in localStorage (never rename one)
 *   group   heading in the picker
 *   size    'third' | 'wide' | 'full' — width in the 6-column widget grid
 *   render  receives the shared context built in Overview.jsx
 */
export const WIDGET_GROUPS = [
  { id: 'week', label: 'This week' },
  { id: 'courses', label: 'Courses' },
  { id: 'insights', label: 'From Insights' },
]

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

export const WIDGETS = [
  // ── This week (the three stat tiles Overview used to show by default) ──
  {
    id: 'week-focus',
    group: 'week',
    size: 'third',
    title: 'Focus time this week',
    description: 'Completed study time with a bar per day.',
    render: ({ sessions, completed, weekDates }) => {
      const daily = weekDates.map((date) => {
        const key = dateKey(date)
        return sessions
          .filter((s) => s.date === key && completed.includes(s.id) && s.kind !== 'break')
          .reduce((sum, s) => sum + (Number(s.length) || 0), 0)
      })
      const weekMinutes = daily.reduce((sum, m) => sum + m, 0)
      const max = Math.max(...daily, 60)
      return (
        <Stat
          title="Focus time this week"
          value={`${Math.floor(weekMinutes / 60)}h ${weekMinutes % 60}m`}
          note="Completed study blocks"
        >
          <div className="mini-bars">
            {daily.map((mins, i) => (
              <i key={i} style={{ height: `${mins > 0 ? Math.max(20, Math.round((mins / max) * 100)) : 10}%` }} title={`${mins} min`} />
            ))}
          </div>
        </Stat>
      )
    },
  },
  {
    id: 'week-completion',
    group: 'week',
    size: 'third',
    title: 'Weekly completion',
    description: 'Share of planned blocks you have finished.',
    render: ({ completion, completed, sessions }) => {
      const studySessions = sessions.filter((s) => s.kind !== 'break')
      const completedStudyCount = studySessions.filter((s) => completed.includes(s.id)).length
      return (
        <Stat title="Weekly completion" value={`${completion}%`} note={`${completedStudyCount} of ${studySessions.length} blocks`}>
          <div className="donut-wrap">
            <div className="donut" style={{ '--progress': `${completion}%` }} />
            <span>Mark a block done<br />when you finish it</span>
          </div>
        </Stat>
      )
    },
  },
  {
    id: 'week-streak',
    group: 'week',
    size: 'third',
    title: 'Study streak',
    description: 'Current and best streak in days.',
    render: ({ streak }) => (
      <Stat
        title="Study streak"
        value={plural(streak.currentStreak, 'day', 'days')}
        note={`Best: ${streak.bestStreak} days`}
      >
        <p className="stat-footer">
          {streak.hasCompletedToday
            ? 'Great — streak alive today.'
            : streak.currentStreak > 0
            ? 'Complete a block today to keep it going.'
            : 'Finish your first block to begin a streak.'}
        </p>
      </Stat>
    ),
  },

  // ── Courses ──
  {
    id: 'syllabus-progress',
    group: 'courses',
    size: 'wide',
    title: 'Syllabus progress',
    description: 'Topics ticked off per course.',
    render: ({ courses, onNavigate }) => <SyllabusProgress courses={courses} onManage={() => onNavigate?.('Courses')} />,
  },
  {
    id: 'courses-snapshot',
    group: 'courses',
    size: 'wide',
    title: 'My courses',
    description: 'Share of planned blocks completed per course.',
    render: ({ courses, sessions, completed, onNavigate }) => (
      <CoursesSnapshot courses={courses} sessions={sessions} completed={completed} onManage={() => onNavigate?.('Courses')} />
    ),
  },

  // ── Insights components ──
  {
    id: 'kpi-focus',
    group: 'insights',
    size: 'third',
    title: 'Focus time (range)',
    description: 'Total focus time with change vs the previous period.',
    render: ({ data, days }) => (
      <KpiTile
        label="Focus time"
        value={formatMinutes(data.focus)}
        delta={data.delta ?? undefined}
        footnote={data.delta === null ? `last ${days} days` : `vs previous ${days} days`}
      />
    ),
  },
  {
    id: 'kpi-completion',
    group: 'insights',
    size: 'third',
    title: 'Completion rate',
    description: 'Completed vs planned blocks in the range.',
    render: ({ data }) => (
      <KpiTile
        label="Completion rate"
        value={`${data.completionRate}%`}
        footnote={`${data.completedCount} of ${data.planned} planned blocks`}
      >
        <div className="ins-mini-track tall"><i style={{ width: `${data.completionRate}%` }} /></div>
      </KpiTile>
    ),
  },
  {
    id: 'kpi-active-days',
    group: 'insights',
    size: 'third',
    title: 'Active days',
    description: 'Days you studied, and how many hit your goal.',
    render: ({ data, days, dailyGoalMinutes }) => (
      <KpiTile
        label="Active days"
        value={`${data.activeDays}/${days}`}
        footnote={`${plural(data.goalDays, 'day', 'days')} met the ${dailyGoalMinutes} min goal`}
      />
    ),
  },
  {
    id: 'kpi-avg-session',
    group: 'insights',
    size: 'third',
    title: 'Average session',
    description: 'Typical block length and time per active day.',
    render: ({ data }) => (
      <KpiTile
        label="Average session"
        value={data.avgSession ? `${data.avgSession} min` : '—'}
        footnote={data.avgPerActiveDay ? `${formatMinutes(data.avgPerActiveDay)} per active day` : 'no completed blocks yet'}
      />
    ),
  },
  {
    id: 'streak-card',
    group: 'insights',
    size: 'third',
    title: 'Streak card',
    description: 'Momentum card with this week’s days.',
    render: ({ streak }) => (
      <div className="ins-streak-slot">
        <StreakCard currentStreak={streak.currentStreak} weekDayStatus={streak.weekDayStatus} />
        <p className="ins-streak-best">Best streak: <b>{plural(streak.bestStreak, 'day', 'days')}</b></p>
      </div>
    ),
  },
  {
    id: 'focus-chart',
    group: 'insights',
    size: 'wide',
    title: 'Focus chart',
    description: 'Completed vs planned minutes per day or week.',
    render: ({ data, dailyGoalMinutes }) => <FocusChart data={data} goal={dailyGoalMinutes} />,
  },
  {
    id: 'course-breakdown',
    group: 'insights',
    size: 'third',
    title: 'Time by course',
    description: 'Where your study time goes.',
    render: ({ data }) => <CourseBreakdown data={data} />,
  },
  {
    id: 'tasks',
    group: 'insights',
    size: 'third',
    title: 'Tasks & deadlines',
    description: 'Completion rate, overdue and due soon.',
    render: ({ data }) => <TasksCard stats={data.taskStats} />,
  },
  {
    id: 'rhythm',
    group: 'insights',
    size: 'full',
    title: 'Your rhythm',
    description: 'Best time of day and best weekdays.',
    render: ({ data }) => <RhythmCard data={data} />,
  },
  {
    id: 'heatmap',
    group: 'insights',
    size: 'full',
    title: 'Study activity',
    description: 'Six-month activity heatmap.',
    render: ({ sessions, completed }) => <HeatmapCard sessions={sessions} completed={completed} />,
  },
]

export const WIDGET_BY_ID = new Map(WIDGETS.map((w) => [w.id, w]))
