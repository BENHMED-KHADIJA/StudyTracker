import { useMemo, useEffect, useRef, useId, useState } from 'react'
import { normalizeSyllabus } from '../../../utils/syllabusUtils.js'
import { allTitles } from '../../../utils/chapterUtils.js'
import { COLOR_TO_TYPE } from '../../../utils/courseColors.js'
import { BLOCK_SWATCHES, isHexColor } from '../../../utils/blockColor.js'
import {
  MAX_BLOCK_MINUTES,
  dayDiff,
  daysSpanned,
  formatDuration,
  minutesToTime,
  parseDuration,
  shiftDateKey,
  timeToMinutes,
} from '../../../utils/dateUtils.js'

/* ─── Helpers ─────────────────────────────────────── */
function computeEndTime(startTime, durationMins) {
  if (!startTime || !durationMins) return ''
  return minutesToTime(timeToMinutes(startTime) + Number(durationMins))
}

// Presets shown as chips (minutes) — rendered as 15m, 1h, 1.5h …
const DURATION_PRESETS = [15, 25, 30, 45, 60, 90, 120]

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function offsetDate(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function formatDateLabel(dateStr) {
  if (!dateStr) return ''
  const today = todayStr()
  const tomorrow = offsetDate(1)
  if (dateStr === today) return 'Today'
  if (dateStr === tomorrow) return 'Tomorrow'
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })
}

/* ─── Focus trap ──────────────────────────────────── */
function useFocusTrap(ref, active) {
  useEffect(() => {
    if (!active || !ref.current) return
    const el = ref.current
    const focusable = el.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
    const first = focusable[0]
    const last  = focusable[focusable.length - 1]

    const handleKey = (e) => {
      if (e.key !== 'Tab') return
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus() }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    el.addEventListener('keydown', handleKey)
    // Prefer an explicitly auto-focused input so the title field isn't stolen by the close button
    const initial = el.querySelector('[data-modal-focus]') || first
    if (initial) initial.focus()
    return () => el.removeEventListener('keydown', handleKey)
  }, [active, ref])
}

/* ─── Component ───────────────────────────────────── */
export default function BlockModal({ block, courses, setBlock, onClose, onSubmit }) {
  const uid        = useId()
  const formRef    = useRef(null)
  const isBreak    = block.kind === 'break'
  const isEditing  = block.id !== undefined && block.id !== null
  const [errors, setErrors]   = useState({})
  const [submitted, setSubmitted] = useState(false)
  // While the duration box is being typed in we keep the raw text; otherwise it
  // shows the formatted value (e.g. 270 → "4.5h").
  const [durationDraft, setDurationDraft] = useState(null)

  useFocusTrap(formRef, true)

  // Escape key closes modal
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  /* ── Derived values ── */
  const endTime = useMemo(
    () => computeEndTime(block.time, block.length),
    [block.time, block.length]
  )

  const linkedCourse = courses.find(
    (c) => block.courseId !== '' && block.courseId != null && String(c.id) === String(block.courseId)
  )
  // Prefer the current `chapters` structure (titles across chapters), falling back
  // to legacy flat `syllabus` arrays so older saved courses keep working.
  const syllabusTopics = linkedCourse
    ? Array.isArray(linkedCourse.chapters) && linkedCourse.chapters.length > 0
      ? allTitles(linkedCourse.chapters)
          .map((item, index) => ({ text: String(item.text ?? ''), done: !!item.done, index }))
          .filter((item) => item.text.trim())
      : normalizeSyllabus(linkedCourse.syllabus)
          .map((item, index) => ({ ...item, index }))
          .filter((item) => !item.heading && item.text.trim())
    : []
  const doneTopics  = syllabusTopics.filter((t) => t.done).length
  const totalTopics = syllabusTopics.length

  // Normalize to an array of selected indices (supports legacy single `syllabusIndex`)
  const selectedTopicIndices = useMemo(() => {
    if (Array.isArray(block.syllabusIndices)) return block.syllabusIndices
    return block.syllabusIndex !== '' && block.syllabusIndex != null
      ? [Number(block.syllabusIndex)]
      : []
  }, [block.syllabusIndices, block.syllabusIndex])

  const toggleSyllabusTopic = (idx) => {
    const next = selectedTopicIndices.includes(idx)
      ? selectedTopicIndices.filter((i) => i !== idx)
      : [...selectedTopicIndices, idx]
    setBlock({
      ...block,
      syllabusIndices: next,
      // keep the legacy field in sync so older renders still work
      syllabusIndex: next.length === 1 ? next[0] : '',
    })
  }

  /* ── Helpers ── */
  const updateField = (field, value) => {
    setBlock({ ...block, [field]: value })
    if (submitted) validate({ ...block, [field]: value })
  }

  // The block can end on a later day (23:00 → 03:00 next day). `endDayOffset` is how
  // many midnights it crosses; typing an end time keeps that day, and an end time
  // earlier than the start rolls over to the next day.
  const endDayOffset = block.date && block.time ? daysSpanned(block.time, block.length) : 0
  const endDate = block.date ? shiftDateKey(block.date, endDayOffset) : ''

  const handleEndChange = (value) => {
    if (!value || !block.time) return
    const start = timeToMinutes(block.time)
    const end = timeToMinutes(value)
    if (end === start) return
    let total = endDayOffset * 1440 + end - start
    while (total <= 0) total += 1440
    updateField('length', total)
    setDurationDraft(null)
  }

  // Typing / picking the end day sets the duration from start → that day + current end time.
  const handleEndDateChange = (value) => {
    if (!value || !block.date || !block.time || !endTime) return
    const total = dayDiff(block.date, value) * 1440 + timeToMinutes(endTime) - timeToMinutes(block.time)
    if (total < 5 || total > MAX_BLOCK_MINUTES) return
    updateField('length', total)
    setDurationDraft(null)
  }

  const handleDurationChange = (text) => {
    setDurationDraft(text)
    const mins = parseDuration(text)
    if (mins !== null) {
      const next = { ...block, length: mins }
      setBlock(next)
      if (submitted) validate(next, false)
    } else if (submitted && text.trim() !== '') {
      validate(block, true)
    }
  }

  const durationInvalid =
    durationDraft !== null && durationDraft.trim() !== '' && parseDuration(durationDraft) === null

  const handleCourseChange = (courseId) => {
    const course = courses.find((c) => courseId !== '' && String(c.id) === String(courseId))
    const resolvedId = course ? course.id : ''
    setBlock({
      ...block,
      courseId: resolvedId,
      syllabusIndex: '',
      syllabusIndices: [],
      // Keep title empty/optional unless the user typed one
      title: block.title || '',
      // Derive block type from course color
      type: course ? (COLOR_TO_TYPE[course.color] || 'focus') : 'focus',
    })
  }

  /* ── Validation ── */
  const validate = (b = block, invalidDur = durationInvalid) => {
    const e = {}
    if (!b.date)            e.date  = 'Date is required'
    if (!b.time)            e.time  = 'Start time is required'
    if (invalidDur) e.length = 'Enter a valid duration (e.g. 45, 1.5h, 1h30)'
    else if (!b.length || b.length < 5) e.length = 'Duration must be at least 5 min'
    else if (b.length > MAX_BLOCK_MINUTES) e.length = 'Duration can’t exceed 7 days'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setSubmitted(true)
    if (validate(block, durationInvalid)) onSubmit(e)
  }

  /* ── Quick-date shortcuts ── */
  const DATE_SHORTCUTS = [
    { label: 'Today',    value: todayStr() },
    { label: 'Tomorrow', value: offsetDate(1) },
    { label: 'In 2 days', value: offsetDate(2) },
  ]

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose()
  }

  const titleId     = `${uid}-title`
  const courseId_id = `${uid}-course`
  const syllabusId  = `${uid}-syllabus`
  const dateId      = `${uid}-date`
  const startId     = `${uid}-start`
  const endId       = `${uid}-end`
  const durationId  = `${uid}-duration`
  const notesId     = `${uid}-notes`
  const errorRegion = `${uid}-errors`

  return (
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${uid}-heading`}
      onClick={handleBackdropClick}
    >
      <div className="modal-card" ref={formRef}>
        <form onSubmit={handleSubmit} noValidate>

          {/* ── Header ── */}
          <div className="modal-header">
            <h2 id={`${uid}-heading`}>
              {isEditing ? 'Edit block' : 'New study block'}
            </h2>
            <button
              type="button"
              className="modal-x"
              onClick={onClose}
              aria-label="Close dialog (Esc)"
            >
              <svg width="13" height="13" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <line x1="1" y1="1" x2="11" y2="11"/><line x1="11" y1="1" x2="1" y2="11"/>
              </svg>
            </button>
          </div>

          {/* ── Live error summary (screen readers) ── */}
          {submitted && Object.keys(errors).length > 0 && (
            <div
              id={errorRegion}
              role="alert"
              aria-live="assertive"
              className="modal-error-summary"
            >
              Please fix: {Object.values(errors).join(' · ')}
            </div>
          )}

          {/* ── Type toggle ── */}
          <div
            className="kind-toggle"
            role="group"
            aria-label="Block type"
          >
            {['study', 'break'].map((k) => (
              <button
                key={k}
                type="button"
                className={`kind-chip ${(block.kind || 'study') === k ? 'active' : ''}`}
                aria-pressed={(block.kind || 'study') === k}
                onClick={() => {
                  const next = k === 'break'
                    ? { ...block, kind: k, courseId: '', syllabusIndex: '', syllabusIndices: [], type: 'break' }
                    : { ...block, kind: k, type: linkedCourse ? (COLOR_TO_TYPE[linkedCourse.color] || 'focus') : 'focus' }
                  setBlock(next)
                  if (submitted) validate(next)
                }}
              >
                {k === 'study' ? (
                  <><span aria-hidden="true">◎</span> Study</>
                ) : (
                  <><span aria-hidden="true">◌</span> Break</>
                )}
              </button>
            ))}
          </div>

          {/* ── Course (study only) ── */}
          {!isBreak && (
            <div className="modal-section">
              <label className="modal-label" htmlFor={courseId_id}>Course</label>
              <select
                id={courseId_id}
                className="modal-input"
                value={block.courseId ?? ''}
                onChange={(e) => handleCourseChange(e.target.value)}
                aria-describedby={linkedCourse ? `${uid}-course-hint` : undefined}
              >
                <option value="">No course</option>
                {courses.map((c) => (
                  <option value={c.id} key={c.id}>{c.icon} {c.name}</option>
                ))}
              </select>

              {/* Course progress hint */}
              {linkedCourse && totalTopics > 0 && (
                <div id={`${uid}-course-hint`} className="modal-course-hint">
                  <div className="modal-hint-track">
                    <div
                      className="modal-hint-fill"
                      style={{ width: `${Math.round((doneTopics / totalTopics) * 100)}%` }}
                    />
                  </div>
                  <span>{doneTopics}/{totalTopics} topics done</span>
                </div>
              )}
            </div>
          )}

          {/* ── Syllabus topics (multi-select) ── */}
          {!isBreak && syllabusTopics.length > 0 && (
            <div className="modal-section">
              <span className="modal-label" id={`${uid}-syl-label`}>
                Syllabus topics
                <span className="field-hint">
                  {selectedTopicIndices.length > 0
                    ? `${selectedTopicIndices.length} selected`
                    : 'optional · pick any'}
                </span>
              </span>

              <div
                className="syllabus-chip-grid"
                role="group"
                aria-labelledby={`${uid}-syl-label`}
              >
                {syllabusTopics.map((topic, n) => {
                  const selected = selectedTopicIndices.includes(topic.index)
                  return (
                    <button
                      key={topic.index}
                      type="button"
                      className={`syllabus-chip ${selected ? 'active' : ''} ${topic.done ? 'done' : ''}`}
                      aria-pressed={selected}
                      onClick={() => toggleSyllabusTopic(topic.index)}
                    >
                      <span className="syllabus-chip-check" aria-hidden="true">
                        {selected || topic.done ? '✓' : n + 1}
                      </span>
                      {topic.text}
                    </button>
                  )
                })}
              </div>

              <p id={`${uid}-syl-hint`} className="modal-field-hint">
                Linking topics helps track syllabus completion automatically.
              </p>
            </div>
          )}

          {/* ── Title ── */}
          <div className="modal-section">
            <label className="modal-label" htmlFor={titleId}>
              {isBreak ? 'Break label' : 'Session title'} <span className="field-hint">optional</span>
            </label>
            <input
              id={titleId}
              className="modal-input"
              value={block.title || ''}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder={
                isBreak
                  ? 'e.g. Walk, lunch, prayer'
                  : linkedCourse
                  ? `e.g. ${linkedCourse.name} — chapter review`
                  : 'e.g. Chapter 4 review'
              }
              data-modal-focus={!linkedCourse ? '' : undefined}
            />
          </div>

          {/* ── Block colour ── */}
          <div className="modal-section">
            <span className="modal-label" id={`${uid}-color-label`}>
              Block color
              <span className="field-hint">{isHexColor(block.color) ? block.color.toLowerCase() : 'auto · follows the course'}</span>
            </span>
            <div className="block-color-row" role="radiogroup" aria-labelledby={`${uid}-color-label`}>
              <button
                type="button"
                role="radio"
                aria-checked={!isHexColor(block.color)}
                className={`block-swatch is-auto ${!isHexColor(block.color) ? 'active' : ''}`}
                onClick={() => updateField('color', '')}
                title="Automatic — use the course or type colour"
              >
                Auto
              </button>
              {BLOCK_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  role="radio"
                  aria-checked={block.color?.toLowerCase() === sw.hex}
                  aria-label={sw.label}
                  title={sw.label}
                  className={`block-swatch ${block.color?.toLowerCase() === sw.hex ? 'active' : ''}`}
                  style={{ background: sw.hex }}
                  onClick={() => updateField('color', sw.hex)}
                />
              ))}
              <label
                className={`block-swatch is-custom ${isHexColor(block.color) && !BLOCK_SWATCHES.some((sw) => sw.hex === block.color.toLowerCase()) ? 'active' : ''}`}
                title="Pick any color"
              >
                <input
                  type="color"
                  className="block-color-input"
                  value={isHexColor(block.color) ? block.color : '#4fa77c'}
                  onChange={(e) => updateField('color', e.target.value)}
                  aria-label="Pick a custom color"
                />
                <span aria-hidden="true">+</span>
              </label>
            </div>
          </div>

          {/* ── Date ── */}
          <div className="modal-section">
            <label className="modal-label" htmlFor={dateId}>Date</label>

            {/* Quick date shortcuts */}
            <div className="date-shortcuts" role="group" aria-label="Quick date selection">
              {DATE_SHORTCUTS.map(({ label, value }) => (
                <button
                  key={value}
                  type="button"
                  className={`date-chip ${block.date === value ? 'active' : ''}`}
                  onClick={() => updateField('date', value)}
                  aria-pressed={block.date === value}
                >
                  {label}
                </button>
              ))}
            </div>

            <input
              id={dateId}
              className={`modal-input ${errors.date ? 'input-error' : ''}`}
              type="date"
              value={block.date || ''}
              onChange={(e) => updateField('date', e.target.value)}
              aria-required="true"
              aria-invalid={!!errors.date}
            />
            {block.date && (
              <span className="modal-date-preview" aria-live="polite">
                {formatDateLabel(block.date)}
              </span>
            )}
            {errors.date && (
              <span className="modal-field-error" role="alert">{errors.date}</span>
            )}
          </div>

          {/* ── Time row ── */}
          <div className="modal-time-row">
            <div className="modal-section" style={{ flex: 1 }}>
              <label className="modal-label" htmlFor={startId}>Start</label>
              <input
                id={startId}
                className={`modal-input ${errors.time ? 'input-error' : ''}`}
                type="time"
                value={block.time || ''}
                onChange={(e) => updateField('time', e.target.value)}
                aria-required="true"
                aria-invalid={!!errors.time}
              />
              {errors.time && (
                <span className="modal-field-error" role="alert">{errors.time}</span>
              )}
            </div>

            <div className="modal-time-arrow" aria-hidden="true">→</div>

            <div className="modal-section" style={{ flex: 1 }}>
              <label className="modal-label" htmlFor={endId}>End</label>
              <input
                id={endId}
                className="modal-input"
                type="time"
                value={endTime}
                onChange={(e) => handleEndChange(e.target.value)}
                disabled={!block.time}
                aria-label={`End time${endTime ? `, currently ${endTime}` : ''}`}
              />
            </div>
          </div>

          {/* ── End day (for blocks that run past midnight, or span several days) ── */}
          <div className="modal-section end-day-row">
            <label className="modal-label" htmlFor={`${uid}-endday`}>Ends on</label>
            <div className="end-day-controls">
              <input
                id={`${uid}-endday`}
                className="modal-input"
                type="date"
                value={endDate}
                min={block.date || undefined}
                onChange={(e) => handleEndDateChange(e.target.value)}
                disabled={!block.date || !block.time}
              />
              <span className={`end-day-badge ${endDayOffset > 0 ? 'is-next' : ''}`} aria-live="polite">
                {endDayOffset === 0 ? 'same day' : `+${endDayOffset} day${endDayOffset > 1 ? 's' : ''} · ${formatDateLabel(endDate)}`}
              </span>
            </div>
          </div>

          {/* ── Duration ── */}
          <div className="modal-section">
            <label className="modal-label" htmlFor={durationId}>
              Duration
              {endTime && block.time && (
                <span className="field-hint" aria-live="polite">
                  {block.time} → {endTime}{endDayOffset > 0 ? ` +${endDayOffset}d` : ''}
                </span>
              )}
            </label>
            <div
              className="duration-row"
              role="group"
              aria-label="Quick duration presets"
            >
              {DURATION_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`duration-chip ${block.length === m ? 'active' : ''}`}
                  aria-pressed={block.length === m}
                  onClick={() => { updateField('length', m); setDurationDraft(null) }}
                >
                  {formatDuration(m)}
                </button>
              ))}
              <input
                id={durationId}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="4.5h"
                value={durationDraft ?? formatDuration(block.length || 30)}
                onChange={(e) => handleDurationChange(e.target.value)}
                onFocus={(e) => e.target.select()}
                onBlur={() => setDurationDraft(null)}
                className={`duration-custom ${errors.length || durationInvalid ? 'input-error' : ''}`}
                title="Type minutes or hours: 90 · 1.5h · 4.5h · 1h30"
                aria-label="Custom duration — minutes or hours, for example 90, 1.5h or 4.5h"
                aria-required="true"
                aria-invalid={!!errors.length || durationInvalid}
              />
            </div>
            {errors.length && (
              <span className="modal-field-error" role="alert">{errors.length}</span>
            )}
          </div>

          {/* ── Notes ── */}
          {!isBreak && (
            <div className="modal-section">
              <label className="modal-label" htmlFor={notesId}>
                Notes <span className="field-hint">optional</span>
              </label>
              <textarea
                id={notesId}
                className="modal-input modal-textarea"
                value={block.notes || ''}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="What do you plan to cover in this session?"
                rows={2}
                aria-describedby={`${uid}-notes-hint`}
              />
              <p id={`${uid}-notes-hint`} className="modal-field-hint">
                Shown as a preview on the schedule.
              </p>
            </div>
          )}

          {/* ── Actions ── */}
          <div className="modal-actions">
            <button
              type="button"
              className="cancel"
              onClick={onClose}
              aria-keyshortcuts="Escape"
            >
              Cancel
            </button>
            <button
              className="add-btn"
              type="submit"
              aria-label={isEditing ? 'Save changes to block' : 'Add new study block'}
            >
              {isEditing ? 'Save changes' : 'Add block'}
            </button>
          </div>

          {/* Keyboard hint */}
          <p className="modal-kbd-hint" aria-hidden="true">
            <kbd>Esc</kbd> to close · <kbd>Enter</kbd> to save
          </p>

        </form>
      </div>
    </div>
  )
}
