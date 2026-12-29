import InsightCard, { EmptyHint } from './InsightCard.jsx'

const ICON = { good: '↗', warn: '!', info: '•' }

export default function HighlightsCard({ items }) {
  return (
    <InsightCard title="Highlights" subtitle="What stands out in this period">
      {items.length === 0 ? (
        <EmptyHint>Insights appear once you complete your first study block.</EmptyHint>
      ) : (
        <ul className="ins-highlights">
          {items.map((h, i) => (
            <li key={i} className={`tone-${h.tone}`}>
              <span className="ins-hl-icon" aria-hidden="true">{ICON[h.tone]}</span>
              <span>{h.text}</span>
            </li>
          ))}
        </ul>
      )}
    </InsightCard>
  )
}
