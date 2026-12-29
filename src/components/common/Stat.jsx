import CountUpText from '../../fx/CountUpText.jsx'

export default function Stat({ title, value, note, children }) {
  return (
    <article className="stat">
      <div className="stat-title">{title}</div>
      <div className="stat-row">
        <span className="stat-value"><CountUpText text={value} /></span>
        {note && <span className="stat-note">{note}</span>}
      </div>
      {children}
    </article>
  )
}
