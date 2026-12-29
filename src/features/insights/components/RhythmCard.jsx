import InsightCard, { EmptyHint } from './InsightCard.jsx'
import { formatMinutes } from '../../../utils/insightsUtils.js'

function MiniBars({ items, valueKey = 'minutes', format }) {
  const max = Math.max(...items.map((i) => i[valueKey]), 1)
  const top = items.reduce((a, b) => (b[valueKey] > a[valueKey] ? b : a))
  return (
    <div className="ins-mini-bars">
      {items.map((item) => (
        <div key={item.label} className={`ins-mini-col ${item === top && top[valueKey] > 0 ? 'is-top' : ''}`} title={`${item.label}: ${format(item[valueKey])}`}>
          <span className="ins-mini-val">{item[valueKey] > 0 ? format(item[valueKey]) : ''}</span>
          <div className="ins-mini-bar"><i style={{ height: `${(item[valueKey] / max) * 100}%` }} /></div>
          <span className="ins-mini-label">{item.label}</span>
          {item.hint && <span className="ins-mini-hint">{item.hint}</span>}
        </div>
      ))}
    </div>
  )
}

export default function RhythmCard({ data }) {
  return (
    <InsightCard title="Your rhythm" subtitle="When you study best" className="ins-full" widgetId="rhythm">
      {!data.hasData ? (
        <EmptyHint>Complete a few blocks to reveal your best days and times.</EmptyHint>
      ) : (
        <div className="ins-rhythm">
          <div>
            <h3>Time of day</h3>
            <MiniBars items={data.byPart} format={formatMinutes} />
          </div>
          <div>
            <h3>Average per weekday</h3>
            <MiniBars items={data.byWeekday} format={formatMinutes} />
          </div>
        </div>
      )}
    </InsightCard>
  )
}
