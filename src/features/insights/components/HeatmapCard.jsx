import { useMemo } from 'react'
import InsightCard from './InsightCard.jsx'

const WEEKS = 26
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun']

const level = (m) => (m === 0 ? 0 : m <= 30 ? 1 : m <= 60 ? 2 : m <= 120 ? 3 : 4)
const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export default function HeatmapCard({ sessions = [], completed = [] }) {
  const { cells, months, total, activeDays } = useMemo(() => {
    const done = new Set(completed)
    const byDay = {}
    sessions.forEach((s) => {
      if (!done.has(s.id) || s.kind === 'break' || !s.date) return
      byDay[s.date] = (byDay[s.date] || 0) + (Number(s.length) || 0)
    })

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const start = new Date(today)
    start.setDate(today.getDate() - ((today.getDay() + 6) % 7) - (WEEKS - 1) * 7)

    const cells = []
    const months = []
    let lastMonth = -1
    for (let w = 0; w < WEEKS; w++) {
      for (let d = 0; d < 7; d++) {
        const date = new Date(start)
        date.setDate(start.getDate() + w * 7 + d)
        const key = keyOf(date)
        cells.push({ key, w, d, mins: byDay[key] || 0, future: date > today, date })
        if (d === 0 && date.getMonth() !== lastMonth && date.getDate() <= 7) {
          months.push({ w, label: MONTHS[date.getMonth()] })
          lastMonth = date.getMonth()
        }
      }
    }
    const inGrid = cells.filter((c) => !c.future)
    return {
      cells,
      months,
      total: inGrid.reduce((t, c) => t + c.mins, 0),
      activeDays: inGrid.filter((c) => c.mins > 0).length,
    }
  }, [sessions, completed])

  return (
    <InsightCard
      title="Study activity"
      subtitle={`${activeDays} active day${activeDays === 1 ? '' : 's'} · ${Math.floor(total / 60)}h ${total % 60}m in the last ${WEEKS} weeks`}
      className="ins-full"
      widgetId="heatmap"
      action={
        <div className="heat-legend" aria-hidden="true">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`heat-cell lv-${l}`} />)}
          <span>More</span>
        </div>
      }
    >
      <div className="heat-scroll">
        <div className="heat-grid" style={{ '--weeks': WEEKS }}>
          {months.map((m) => (
            <span key={m.w} className="heat-month" style={{ gridColumn: m.w + 2, gridRow: 1 }}>{m.label}</span>
          ))}
          {DAY_LABELS.map((l, i) => (
            <span key={i} className="heat-day" style={{ gridColumn: 1, gridRow: i + 2 }}>{l}</span>
          ))}
          {cells.map((c) => (
            <i
              key={c.key}
              className={`heat-cell ${c.future ? 'future' : `lv-${level(c.mins)}`}`}
              style={{ gridColumn: c.w + 2, gridRow: c.d + 2 }}
              title={c.future ? '' : `${c.key}: ${c.mins ? `${c.mins} min` : 'no study'}`}
            />
          ))}
        </div>
      </div>
    </InsightCard>
  )
}
