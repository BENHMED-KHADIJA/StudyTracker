import InsightCard, { EmptyHint } from './InsightCard.jsx'

export default function TasksCard({ stats }) {
  return (
    <InsightCard title="Tasks & deadlines" subtitle="All tasks, regardless of range" widgetId="tasks">
      {stats.total === 0 ? (
        <EmptyHint>No tasks yet. Add assignments or goals on the Tasks page.</EmptyHint>
      ) : (
        <>
          <div className="ins-task-top">
            <strong>{stats.rate}%</strong>
            <span>{stats.done} of {stats.total} done</span>
          </div>
          <div className="ins-mini-track tall"><i style={{ width: `${stats.rate}%` }} /></div>
          <div className="ins-chips">
            <span className={`ins-chip ${stats.overdue ? 'bad' : ''}`}><b>{stats.overdue}</b> overdue</span>
            <span className="ins-chip"><b>{stats.dueSoon}</b> due in 7 days</span>
            <span className="ins-chip"><b>{stats.open}</b> open</span>
          </div>
          <h3 className="ins-sub-h">Open by priority</h3>
          <div className="ins-prio">
            {['high', 'medium', 'low'].map((p) => (
              <span key={p} className={`ins-prio-item prio-${p}`}><i /> {p} <b>{stats.priority[p]}</b></span>
            ))}
          </div>
        </>
      )}
    </InsightCard>
  )
}
