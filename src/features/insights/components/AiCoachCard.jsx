import { useMemo, useState } from 'react'
import InsightCard from './InsightCard.jsx'
import { runWithKeys, PROVIDERS } from '../../../lib/aiProviders.js'
import { COACH_SYSTEM, buildCoachContext, parseCoachReply } from '../../../utils/aiCoach.js'
import { COLOR_TO_TYPE } from '../../../utils/courseColors.js'
import { formatDuration } from '../../../utils/dateUtils.js'
import { usePersistentState } from '../../../hooks/usePersistentState.js'

const ICON = { good: '↗', warn: '!', info: '•' }

const niceDate = (key) => {
  if (!key) return ''
  return new Date(`${key}T00:00:00`).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })
}

export default function AiCoachCard({ data, sessions, completed, courses, tasks, streak, days, apiKeys, onSuggestBlock }) {
  const { usableKeys, keys, recordResult } = apiKeys
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // The last analysis is kept so it is still there after a reload.
  const [saved, setSaved] = usePersistentState('rhythm-ai-last', null)

  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses])

  const analyze = async () => {
    setLoading(true)
    setError('')
    try {
      const context = buildCoachContext({ data, sessions, completed, courses, tasks, streak, days })
      const prompt = `Learner snapshot (last ${days} days):\n${JSON.stringify(context)}`
      const { text, key } = await runWithKeys(usableKeys, { system: COACH_SYSTEM, prompt, json: true }, recordResult)
      const reply = parseCoachReply(text, courses, context.today)
      setSaved({
        reply,
        at: Date.now(),
        days,
        via: `${PROVIDERS[key.provider].short} · ${key.model || PROVIDERS[key.provider].defaultModel}`,
      })
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  // Opens the block editor pre-filled so the person reviews before anything is saved.
  const suggest = (block) => {
    const course = block.courseId != null ? courseById.get(block.courseId) : null
    onSuggestBlock({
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

  const reply = saved?.reply
  const noKeys = keys.length === 0
  const nothingUsable = !noKeys && usableKeys.length === 0

  return (
    <InsightCard
      title="AI coach"
      subtitle="Reads your habits and patterns, then suggests plans, recalls and improvements."
      className="ins-full ai-coach-card"
      action={
        <button className="add-btn ai-analyze" onClick={analyze} disabled={loading || usableKeys.length === 0}>
          {loading ? 'Analyzing…' : reply ? 'Analyze again' : 'Analyze my rhythm'}
        </button>
      }
    >
      {noKeys && <p className="ins-empty">Add an API key below (Gemini, OpenAI or Claude) to turn this on.</p>}
      {nothingUsable && <p className="ins-empty">All saved keys are disabled or were rejected — enable or replace one below.</p>}
      {error && <p className="ai-error" role="alert">{error}</p>}
      {!reply && !error && !noKeys && !nothingUsable && !loading && (
        <p className="ins-empty">
          Sends a summary of your stats — times of day, completion, course progress, task titles — never your notes.
        </p>
      )}

      {reply && (
        <div className="ai-result">
          {reply.summary && <p className="ai-summary">{reply.summary}</p>}

          {reply.patterns.length > 0 && (
            <section>
              <h3>Patterns</h3>
              <ul className="ins-highlights">
                {reply.patterns.map((p, i) => (
                  <li key={i} className={`tone-${p.tone}`}>
                    <span className="ins-hl-icon" aria-hidden="true">{ICON[p.tone]}</span>
                    <span>{p.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {reply.plan.length > 0 && (
            <section>
              <h3>Suggested plan</h3>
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
            </section>
          )}

          {reply.recalls.length > 0 && (
            <section>
              <h3>Recalls</h3>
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
            </section>
          )}

          {reply.improvements.length > 0 && (
            <section>
              <h3>Improvements</h3>
              <ul className="ins-highlights">
                {reply.improvements.map((item, i) => (
                  <li key={i} className="tone-info">
                    <span className="ins-hl-icon" aria-hidden="true">+</span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="ai-foot">
            {new Date(saved.at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })} · last {saved.days} days · via {saved.via}.
            AI suggestions can be wrong — check them before you rely on them.
          </p>
        </div>
      )}
    </InsightCard>
  )
}
