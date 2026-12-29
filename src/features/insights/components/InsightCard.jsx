import { PinButton } from '../../overview/widgets/OverviewWidgets.jsx'

/**
 * Shared shell for every block on the Insights page.
 * Pass `widgetId` to let the person add this card to their Overview page.
 */
export default function InsightCard({ title, subtitle, action, widgetId, className = '', children }) {
  return (
    <section className={`ins-card ${className}`}>
      <header className="ins-card-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {(action || widgetId) && (
          <div className="ins-card-actions">
            {action}
            <PinButton widgetId={widgetId} />
          </div>
        )}
      </header>
      {children}
    </section>
  )
}

export function EmptyHint({ children }) {
  return <p className="ins-empty">{children}</p>
}
