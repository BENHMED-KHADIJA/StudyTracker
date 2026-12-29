import { useMemo } from 'react'
import InsightCard from '../../insights/components/InsightCard.jsx'
import { COLOR_TO_TYPE } from '../../../utils/courseColors.js'
import { formatDuration } from '../../../utils/dateUtils.js'

const niceDate = (key) => {
  if (!key) return ''
  return new Date(`${key}T00:00:00`).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })
}

/** Plan, recalls and improvements from the latest AI analysis. */
export default function AiCoachCard({ reply, courses, onSuggestBlock }) {
  const courseById = useMemo(() => new Map(courses.map((c) => [String(c.id), c])), [courses])
  if (!reply) return null

  // Opens the block editor pre-filled so the person reviews before anything is saved.
  const suggest = (block) => {
    const course = block.courseId != null ? courseById.get(String(block.courseId)) : null
    onSuggestBlock?.({
      kind: 'study',
      title: block.title,
      date: block.date,
      time: block.time,
      length: block.minutes,
      courseId: course ? course.id : '',
      type: course ? COLOR_TO_TYPE[course.color] || 'focus' : 'focus',
      notes: block.why || '',
    })
  }

  return (
    <>
      <div className="ins-grid">
        {reply.plan.length > 0 && (
          <InsightCard title="Suggested plan" subtitle="Blocks worth scheduling in the next two weeks" className="ins-wide">
            <ul className="ai-items">
              {reply.plan.map((p, i) => (
                <li key={i}>
                  <div>
                    <strong>{p.title}</strong>
                    <span className="ai-item-meta">{niceDate(p.date)} · {p.time} · {formatDuration(p.minutes)}</span>
                    {p.why && <span className="ai-item-why">{p.why}</span>}
                  </div>
                  <button type="button" className="secondary-btn" onClick={() => suggest(p)}>Add to schedule</button>
                </li>
              ))}
            </ul>
          </InsightCard>
        )}

        {reply.recalls.length > 0 && (
          <InsightCard title="Recalls" subtitle="Short reviews to keep material fresh">
            <ul className="ai-items">
              {reply.recalls.map((r, i) => (
                <li key={i}>
                  <div>
                    <strong>{r.topic}</strong>
                    <span className="ai-item-meta">
                      {r.date ? `${niceDate(r.date)} · ` : ''}{formatDuration(r.minutes)} review
                    </span>
                    {r.why && <span className="ai-item-why">{r.why}</span>}
                  </div>
                  {r.date && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => suggest({ title: `Review: ${r.topic}`, date: r.date, time: '19:00', minutes: r.minutes, courseId: r.courseId, why: r.why })}
                    >
                      Add to schedule
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </InsightCard>
        )}
      </div>

      {reply.improvements.length > 0 && (
        <div className="ins-grid">
          <InsightCard title="Improvements" subtitle="Small habit and planning changes" className="ins-full">
            <ul className="ins-highlights">
              {reply.improvements.map((item, i) => (
                <li key={i} className="tone-info">
                  <span className="ins-hl-icon" aria-hidden="true">+</span>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </InsightCard>
        </div>
      )}
    </>
  )
}
