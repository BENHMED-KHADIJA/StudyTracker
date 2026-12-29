import { useEffect } from 'react'
import { useOverviewWidgets } from '../../../hooks/useOverviewWidgets.jsx'
import { WIDGETS, WIDGET_BY_ID, WIDGET_GROUPS } from './widgetRegistry.jsx'

/** The chosen widgets, in the order the person arranged them. */
export function WidgetGrid({ ctx, editing }) {
  const store = useOverviewWidgets()
  if (!store) return null
  const items = store.ids.map((id) => WIDGET_BY_ID.get(id)).filter(Boolean)
  if (items.length === 0) return null

  return (
    <section className={`ow-grid ${editing ? 'is-editing' : ''}`} aria-label="Overview widgets">
      {items.map((w, index) => (
        <div key={w.id} className={`ow-item ow-size-${w.size}`}>
          {editing && (
            <div className="ow-controls" role="group" aria-label={`Arrange ${w.title}`}>
              <button type="button" onClick={() => store.move(w.id, -1)} disabled={index === 0} aria-label="Move earlier" title="Move earlier">↑</button>
              <button type="button" onClick={() => store.move(w.id, 1)} disabled={index === items.length - 1} aria-label="Move later" title="Move later">↓</button>
              <button type="button" className="danger" onClick={() => store.remove(w.id)} aria-label={`Remove ${w.title}`} title="Remove from Overview">✕</button>
            </div>
          )}
          {w.render(ctx)}
        </div>
      ))}
    </section>
  )
}

/** Panel with every available widget; tick to add, untick to remove. */
export function WidgetPicker({ onClose }) {
  const store = useOverviewWidgets()

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!store) return null

  return (
    <section className="ow-picker" aria-label="Choose Overview widgets">
      <header className="ow-picker-head">
        <div>
          <h2>Customize Overview</h2>
          <p className="section-label">
            Overview stays clean until you add something. Everything here also lives in Insights.
          </p>
        </div>
        <div className="ow-picker-actions">
          {store.ids.length > 0 && (
            <button type="button" className="secondary-btn" onClick={store.clear}>Remove all</button>
          )}
          <button type="button" className="add-btn" onClick={onClose}>Done</button>
        </div>
      </header>

      {WIDGET_GROUPS.map((group) => (
        <div key={group.id} className="ow-picker-group">
          <h3>{group.label}</h3>
          <ul>
            {WIDGETS.filter((w) => w.group === group.id).map((w) => {
              const on = store.has(w.id)
              return (
                <li key={w.id}>
                  <label className={`ow-option ${on ? 'is-on' : ''}`}>
                    <input type="checkbox" checked={on} onChange={() => store.toggle(w.id)} />
                    <span className="ow-option-text">
                      <strong>{w.title}</strong>
                      <span>{w.description}</span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </section>
  )
}

/** Small button on Insights cards that adds/removes the card from Overview. */
export function PinButton({ widgetId, className = '' }) {
  const store = useOverviewWidgets()
  if (!store || !widgetId || !WIDGET_BY_ID.has(widgetId)) return null
  const pinned = store.has(widgetId)
  const label = pinned ? 'Remove from Overview' : 'Add to Overview'
  return (
    <button
      type="button"
      className={`pin-btn ${pinned ? 'is-pinned' : ''} ${className}`}
      onClick={() => store.toggle(widgetId)}
      aria-pressed={pinned}
      aria-label={label}
      title={label}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {pinned ? <polyline points="3,8.5 6.5,12 13,4.5" /> : <><line x1="8" y1="3" x2="8" y2="13" /><line x1="3" y1="8" x2="13" y2="8" /></>}
      </svg>
    </button>
  )
}
