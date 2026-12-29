import InsightCard, { EmptyHint } from './InsightCard.jsx'
import { accentFor } from '../../../utils/courseColors.js'
import { formatMinutes } from '../../../utils/insightsUtils.js'

export default function CourseBreakdown({ data }) {
  const rows = data.byCourse
  const total = rows.reduce((t, r) => t + r.done, 0)

  // conic-gradient stops for the donut
  let acc = 0
  const stops = rows
    .filter((r) => r.done > 0)
    .map((r) => {
      const from = (acc / total) * 100
      acc += r.done
      return `${accentFor(r.course)} ${from}% ${(acc / total) * 100}%`
    })

  return (
    <InsightCard title="Time by course" subtitle={`Completed minutes, last ${data.days} days`} widgetId="course-breakdown">
      {rows.length === 0 && <EmptyHint>Add courses and link your blocks to them.</EmptyHint>}
      {rows.length > 0 && (
        <div className="ins-course-layout">
          <div
            className="ins-donut"
            style={{ background: total > 0 ? `conic-gradient(${stops.join(',')})` : 'var(--line)' }}
            role="img"
            aria-label="Share of time per course"
          >
            <div className="ins-donut-hole">
              <strong>{formatMinutes(total)}</strong>
              <span>total</span>
            </div>
          </div>
          <ul className="ins-course-list">
            {rows.map((r) => {
              const pct = total ? Math.round((r.done / total) * 100) : 0
              const fill = r.planned ? Math.min(100, Math.round((r.done / r.planned) * 100)) : 0
              return (
                <li key={r.id}>
                  <div className="ins-course-line">
                    <span className="ins-dot" style={{ background: accentFor(r.course) }} />
                    <span className="ins-course-name">{r.name}</span>
                    <span className="ins-course-val">{formatMinutes(r.done)}</span>
                  </div>
                  <div className="ins-mini-track" title={`${fill}% of planned time completed`}>
                    <i style={{ width: `${fill}%`, background: accentFor(r.course) }} />
                  </div>
                  <span className="ins-course-sub">{total > 0 ? `${pct}% of your time · ` : ''}{r.planned ? `${fill}% of ${formatMinutes(r.planned)} planned` : 'nothing planned'}</span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </InsightCard>
  )
}
