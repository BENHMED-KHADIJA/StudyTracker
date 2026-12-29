import { useEffect, useId, useRef } from 'react'

/**
 * Accessible confirmation modal for destructive delete actions.
 * Reuses the app's existing .modal / .modal-card styles.
 */
export default function ConfirmDeleteModal({
  title,
  description,
  items = [],
  note = '',
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}) {
  const uid = useId()
  const cardRef = useRef(null)
  const cancelBtnRef = useRef(null)

  // Focus Cancel by default and trap Tab focus within the dialog
  useEffect(() => {
    const el = cardRef.current
    if (!el) return undefined

    cancelBtnRef.current?.focus()

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCancel?.()
        return
      }
      if (e.key !== 'Tab') return
      const focusable = el.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last.focus()
        }
      } else if (document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onCancel])

  const previewLimit = 6
  const visibleItems = items.slice(0, previewLimit)
  const extraCount = items.length - visibleItems.length

  return (
    <div
      className="modal"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={`${uid}-title`}
      aria-describedby={`${uid}-desc`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel?.()
      }}
    >
      <div className="modal-card confirm-modal-card" ref={cardRef}>
        <div className="modal-header">
          <h2 id={`${uid}-title`}>{title}</h2>
          <button
            type="button"
            className="modal-x"
            onClick={onCancel}
            aria-label="Close dialog (Esc)"
          >
            <svg width="13" height="13" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <line x1="1" y1="1" x2="11" y2="11" /><line x1="11" y1="1" x2="1" y2="11" />
            </svg>
          </button>
        </div>

        <p id={`${uid}-desc`} className="confirm-modal-desc">
          {description}
        </p>

        {visibleItems.length > 0 && (
          <ul className="confirm-modal-list">
            {visibleItems.map((label, idx) => (
              <li key={idx}>{label}</li>
            ))}
            {extraCount > 0 && (
              <li className="confirm-modal-more">+{extraCount} more</li>
            )}
          </ul>
        )}

        {note && <p className="confirm-modal-note">{note}</p>}

        <div className="modal-actions">
          <button
            ref={cancelBtnRef}
            type="button"
            className="cancel"
            onClick={onCancel}
            aria-keyshortcuts="Escape"
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
