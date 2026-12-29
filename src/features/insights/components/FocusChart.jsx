import InsightCard, { EmptyHint } from './InsightCard.jsx'
import { formatMinutes } from '../../../utils/insightsUtils.js'

const fmtDay = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })

export default function FocusChart({ data, goal }) {
  const { bars, barUnit, hasData } = data
  const max = Math.max(...bars.map((b) => Math.max(b.done, b.planned)), barUnit === 'day' ? goal : 60, 1) * 1.1
  const showGoal = barUnit === 'day'
  // label roughly 6–7 ticks
  const every = Math.max(1, Math.ceil(bars.length / 7))

  return (
    <InsightCard
      title="Focus time"
      subtitle={barUnit === 'day' ? 'Completed study minutes per day' : 'Completed study minutes per week'}
      className="ins-wide"
      widgetId="focus-chart"
      action={
        <div className="ins-legend">
          <span><i className="sw sw-done" /> Completed</span>
          <span><i className="sw sw-plan" /> Planned</span>
          {showGoal && <span><i className="sw sw-goal" /> Goal</span>}
        </div>
      }
    >
      {!hasData && <EmptyHint>Mark a study block as done and your focus time appears here.</EmptyHint>}
      <div className="ins-bars" role="img" aria-label="Focus minutes chart" style={{ opacity: hasData ? 1 : 0.5 }}>
        {showGoal && <span className="ins-goal-line" style={{ bottom: `${(goal / max) * 100}%` }} title={`Daily goal: ${goal} min`} />}
        {bars.map((b, i) => {
          const label = barUnit === 'day' ? fmtDay.format(b.date) : `Week of ${fmtDay.format(b.date)}`
          const hit = showGoal && b.done >= goal
          return (
            <div
              key={b.key}
              className={`ins-bar-col ${b.isToday ? 'is-today' : ''}`}
              title={`${label}\nDone ${formatMinutes(b.done)} · Planned ${formatMinutes(b.planned)}`}
            >
              <div className="ins-bar-track">
                <span className="ins-bar-plan" style={{ height: `${(b.planned / max) * 100}%` }} />
                <span className={`ins-bar-done ${hit ? 'hit' : ''}`} style={{ height: `${(b.done / max) * 100}%` }} />
              </div>
              <span className="ins-bar-tick">{i % every === 0 || i === bars.length - 1 ? (barUnit === 'day' ? b.date.getDate() : fmtDay.format(b.date)) : ''}</span>
            </div>
          )
        })}
      </div>
    </InsightCard>
  )
}
