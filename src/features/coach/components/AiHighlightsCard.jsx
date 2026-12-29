import InsightCard, { EmptyHint } from '../../insights/components/InsightCard.jsx'

const ICON = { good: '↗', warn: '!', info: '•' }

/** AI-written highlights for the chosen period (they no longer come from fixed rules). */
export default function AiHighlightsCard({ coach, days }) {
  const { reply, saved, loading, noKeys, nothingUsable } = coach
  // Replies saved before highlights existed called them "patterns".
  const items = reply?.highlights ?? reply?.patterns ?? []
  const stale = saved && saved.days !== days

  return (
    <InsightCard
      title="Highlights"
      subtitle="What stands out in your learning — written by your AI coach"
      className="ins-full ai-highlights-card"
    >
      {reply?.summary && <p className="ai-summary">{reply.summary}</p>}

      {items.length > 0 && (
        <ul className="ins-highlights">
          {items.map((h, i) => (
            <li key={i} className={`tone-${h.tone}`}>
              <span className="ins-hl-icon" aria-hidden="true">{ICON[h.tone] || ICON.info}</span>
              <span>{h.text}</span>
            </li>
          ))}
        </ul>
      )}

      {!reply && !loading && (
        <EmptyHint>
          {noKeys
            ? 'Add an API key below (Gemini, OpenAI or Claude) to turn on AI highlights.'
            : nothingUsable
            ? 'All saved keys are disabled or were rejected — enable or replace one below.'
            : 'Press “Analyze my rhythm” and the coach will write your highlights. It sends a summary of your stats — times of day, completion, course progress, task titles — never your notes.'}
        </EmptyHint>
      )}
      {loading && <EmptyHint>Reading your habits…</EmptyHint>}

      {reply && items.length === 0 && !loading && (
        <EmptyHint>The coach had no highlights this time — there may not be enough data yet.</EmptyHint>
      )}

      {saved && (
        <p className="ai-foot">
          {new Date(saved.at).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })} · last {saved.days} days · via {saved.via}.
          {stale && ` You are now viewing ${days} days — analyze again to refresh.`}
          {' '}AI suggestions can be wrong — check them before you rely on them.
        </p>
      )}
    </InsightCard>
  )
}
