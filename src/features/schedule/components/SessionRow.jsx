import { isHexColor } from '../../../utils/blockColor.js'
import { daysSpanned, formatDuration, minutesToTime, timeToMinutes } from '../../../utils/dateUtils.js'

export default function SessionRow({
  session,
  complete,
  selectMode = false,
  selected = false,
  onToggleSelect,
  onToggle,
  onEdit,
}) {
  const spill = daysSpanned(session.time, session.length)
  const endTime = minutesToTime(timeToMinutes(session.time) + (Number(session.length) || 0))
  const hasNotes = session.notes && session.notes.trim().length > 0

  const handleCardClick = () => {
    if (selectMode) {
      onToggleSelect?.(session.id)
    } else {
      onEdit?.()
    }
  }

  return (
    <article
      className={`session-row ${complete ? 'is-complete' : ''} ${selectMode ? 'is-selecting' : ''} ${selected ? 'is-selected' : ''}`}
      onClick={handleCardClick}
    >
      {selectMode ? (
        <input
          type="checkbox"
          className="ec-select-check"
          checked={selected}
          onChange={() => onToggleSelect?.(session.id)}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Select session ${session.title || 'Untitled session'}`}
        />
      ) : (
        <button
          type="button"
          className="check-btn"
          onClick={(e) => {
            e.stopPropagation()
            onToggle?.()
          }}
          aria-label={complete ? 'Mark incomplete' : 'Mark complete'}
        >
          {complete ? '✓' : ''}
        </button>
      )}

      <button
        type="button"
        className="session-row-info"
        onClick={(e) => {
          e.stopPropagation()
          handleCardClick()
        }}
        aria-label={selectMode ? `Select ${session.title || 'session'}` : `Edit ${session.title || 'session'}`}
      >
        <strong>
          {isHexColor(session.color) && (
            <i className="session-color-dot" style={{ background: session.color }} aria-hidden="true" />
          )}
          {session.title}
        </strong>
        <span>
          {session.date} · {session.time} → {endTime}{spill > 0 ? ` (+${spill}d)` : ''} · {formatDuration(session.length)}
        </span>
        {hasNotes && !complete && (
          <span className="session-notes-preview">📝 {session.notes}</span>
        )}
      </button>
    </article>
  )
}
