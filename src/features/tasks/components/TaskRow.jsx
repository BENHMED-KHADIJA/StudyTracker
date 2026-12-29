import { useState } from 'react'

const PRIORITY_COLORS = {
  high: { bg: '#fdf0ee', color: '#9b3c2e', border: '#f3c2b8', label: '🔴 High' },
  medium: { bg: '#fffbeb', color: '#8a6928', border: '#f0dba0', label: '🟡 Medium' },
  low: { bg: '#f3f8f0', color: '#3a6137', border: '#c4dfc2', label: '🟢 Low' },
}

function getDueBadge(dueDate) {
  if (!dueDate) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(dueDate + 'T00:00:00')
  const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24))

  if (diffDays < 0) return { label: `Overdue (${dueDate})`, bg: '#fdf0ee', color: '#9b3c2e' }
  if (diffDays === 0) return { label: 'Due today', bg: '#fffbeb', color: '#8a6928' }
  if (diffDays === 1) return { label: 'Due tomorrow', bg: '#fffbeb', color: '#8a6928' }
  if (diffDays <= 7) return { label: `Due in ${diffDays}d`, bg: '#f3f8f0', color: '#3a6137' }
  return { label: dueDate, bg: 'var(--paper)', color: 'var(--muted)' }
}

export default function TaskRow({ task, courses, onToggle, onUpdate, onRemove }) {
  const [editingTitle, setEditingTitle] = useState(false)
  const [draftTitle, setDraftTitle] = useState(task.title)

  const prio = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.medium
  const dueBadge = getDueBadge(task.dueDate)
  const linkedCourse = courses.find((c) => String(c.id) === String(task.courseId))

  const saveTitle = () => {
    if (draftTitle.trim()) onUpdate(task.id, 'title', draftTitle.trim())
    setEditingTitle(false)
  }

  return (
    <article
      className={`task-row ${task.done ? 'task-done' : ''}`}
      style={{ borderLeft: `3px solid ${prio.border}` }}
    >
      {/* Checkbox */}
      <button
        className="task-check"
        onClick={() => onToggle(task.id)}
        aria-label={task.done ? 'Mark incomplete' : 'Mark complete'}
      >
        {task.done ? '✓' : ''}
      </button>

      {/* Main content */}
      <div className="task-content">
        {editingTitle ? (
          <input
            className="task-title-input"
            value={draftTitle}
            autoFocus
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveTitle()
              if (e.key === 'Escape') { setDraftTitle(task.title); setEditingTitle(false) }
            }}
          />
        ) : (
          <strong
            className="task-title"
            onClick={() => { setDraftTitle(task.title); setEditingTitle(true) }}
          >
            {task.title}
          </strong>
        )}

        <div className="task-badges">
          {/* Priority */}
          <span
            className="task-badge"
            style={{ background: prio.bg, color: prio.color, border: `1px solid ${prio.border}` }}
          >
            {prio.label}
          </span>

          {/* Due date */}
          {dueBadge && (
            <span
              className="task-badge"
              style={{ background: dueBadge.bg, color: dueBadge.color }}
            >
              📅 {dueBadge.label}
            </span>
          )}

          {/* Course tag */}
          {linkedCourse && (
            <span className="task-badge task-course-tag">
              {linkedCourse.icon} {linkedCourse.name}
            </span>
          )}
        </div>

        {task.notes && <p className="task-notes">{task.notes}</p>}
      </div>

      {/* Actions */}
      <button className="remove-btn" onClick={() => onRemove(task.id)} title="Remove task">
        Remove
      </button>
    </article>
  )
}
