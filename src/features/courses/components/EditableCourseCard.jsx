import { useEffect, useRef, useState } from 'react'
import { chapterStats } from '../../../utils/chapterUtils.js'
import ChapterEditor from './ChapterEditor.jsx'

const COLOR_OPTIONS = [
  { key: 'mint',  label: 'Sage' },
  { key: 'lav',   label: 'Lavender' },
  { key: 'blush', label: 'Blush' },
  { key: 'sky',   label: 'Sky' },
  { key: 'sand',  label: 'Sand' },
]

export default function EditableCourseCard({
  course,
  sessions,
  completed,
  selectMode = false,
  selected = false,
  onToggleSelect,
  onUpdate,
  onAddChapter,
  onUpdateChapter,
  onRemoveChapter,
  onAddTitle,
  onUpdateTitle,
  onRemoveTitle,
  onRemoveItems,
}) {
  const [expanded, setExpanded] = useState(false)
  const [editingIcon, setEditingIcon] = useState(false)
  const cardRef = useRef(null)

  // Collapse chapters and color picker when clicking outside this course card
  useEffect(() => {
    if (!expanded && !editingIcon) return undefined
    const handleOutside = (e) => {
      if (cardRef.current && !cardRef.current.contains(e.target)) {
        setExpanded(false)
        setEditingIcon(false)
      }
    }
    document.addEventListener('pointerdown', handleOutside)
    return () => document.removeEventListener('pointerdown', handleOutside)
  }, [expanded, editingIcon])

  // Close chapters when entering course-level Select mode
  useEffect(() => {
    if (selectMode) {
      setExpanded(false)
      setEditingIcon(false)
    }
  }, [selectMode])

  // Session-based progress
  const courseSessions  = sessions.filter((s) => s.courseId !== '' && s.courseId != null && String(s.courseId) === String(course.id) && s.kind !== 'break')
  const completedCount  = courseSessions.filter((s) => completed.includes(s.id)).length
  const autoProgress    = courseSessions.length
    ? Math.round((completedCount / courseSessions.length) * 100)
    : 0

  // Chapter/title-based progress
  const { total: totalTitles, done: doneTitles, pct: chaptersProgress } = chapterStats(course.chapters)

  return (
    <article
      ref={cardRef}
      className={`ec-card ${expanded ? 'expanded' : ''} ${selected ? 'is-selected' : ''}`}
      onClick={!selectMode && !expanded ? () => setExpanded(true) : undefined}
    >

      {/* ── Top row ── */}
      <div
        className={`ec-top ${selectMode ? 'is-selecting' : ''}`}
        onClick={selectMode ? () => onToggleSelect?.(course.id) : () => setExpanded(true)}
      >
        {selectMode && (
          <input
            type="checkbox"
            className="ec-select-check ec-course-check"
            checked={selected}
            onChange={() => onToggleSelect?.(course.id)}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Select course ${course.name || 'Untitled course'}`}
          />
        )}

        {/* Icon + color picker */}
        <div className="ec-icon-wrap">
          <div
            className={`ec-icon ec-tone tone-${course.color || 'mint'}`}
            onClick={selectMode ? undefined : () => setEditingIcon(!editingIcon)}
            title={selectMode ? undefined : 'Change color'}
          >
            {course.icon}
          </div>

          {editingIcon && !selectMode && (
            <div className="ec-icon-picker">
              <div className="ecp-colors">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    className={`ecp-color-btn ec-tone tone-${c.key} ${course.color === c.key ? 'active' : ''}`}
                    title={c.label}
                    aria-label={c.label}
                    aria-pressed={course.color === c.key}
                    onClick={() => { onUpdate(course.id, 'color', c.key); setEditingIcon(false) }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Name + goal */}
        <div className="ec-meta">
          <input
            className="ec-name-input"
            value={course.name}
            readOnly={selectMode}
            onChange={(e) => onUpdate(course.id, 'name', e.target.value)}
            placeholder="Course name"
          />
          <input
            className="ec-goal-input"
            value={course.goal ?? ''}
            readOnly={selectMode}
            onChange={(e) => onUpdate(course.id, 'goal', e.target.value)}
            placeholder="Learning objective…"
          />
        </div>

        {/* Progress rings */}
        <div className="ec-progress-col">
          <div className="ec-progress-pair">
            <ProgressRing pct={autoProgress}      label="Sessions"  color="var(--moss)" />
            <ProgressRing pct={chaptersProgress}  label="Titles"    color="var(--sun)"  />
          </div>
          <div className="ec-progress-labels">
            <span>{completedCount}/{courseSessions.length} done</span>
            <span>{doneTitles}/{totalTitles} titles</span>
          </div>
        </div>
      </div>

      {/* ── Chapter / Title tracker ── */}
      {expanded && (
        <ChapterEditor
          course={course}
          onAddChapter={onAddChapter}
          onUpdateChapter={onUpdateChapter}
          onRemoveChapter={onRemoveChapter}
          onAddTitle={onAddTitle}
          onUpdateTitle={onUpdateTitle}
          onRemoveTitle={onRemoveTitle}
          onRemoveItems={onRemoveItems}
          onUpdateCourse={onUpdate}
        />
      )}
    </article>
  )
}

/* Small ring component */
function ProgressRing({ pct, label, color }) {
  const r = 20
  const circ = 2 * Math.PI * r
  const offset = circ * (1 - pct / 100)
  return (
    <div className="ring-wrap" title={`${label}: ${pct}%`}>
      <svg width="52" height="52" viewBox="0 0 52 52">
        <circle cx="26" cy="26" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
        <circle
          cx="26" cy="26" r={r}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 26 26)"
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <span className="ring-pct">{pct}%</span>
    </div>
  )
}
