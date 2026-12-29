import CountUpText from '../../../fx/CountUpText.jsx'
import { PinButton } from '../../overview/widgets/OverviewWidgets.jsx'

/** Headline number with an optional trend badge and footnote. */
export default function KpiTile({ label, value, delta, footnote, widgetId, children }) {
  const hasDelta = typeof delta === 'number'
  return (
    <article className="ins-kpi">
      <PinButton widgetId={widgetId} className="pin-corner" />
      <span className="ins-kpi-label">{label}</span>
      <div className="ins-kpi-row">
        <strong className="ins-kpi-value"><CountUpText text={value} /></strong>
        {hasDelta && (
          <span className={`ins-delta ${delta >= 0 ? 'up' : 'down'}`} title="vs previous period">
            {delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}%
          </span>
        )}
      </div>
      {children}
      {footnote && <span className="ins-kpi-foot">{footnote}</span>}
    </article>
  )
}
