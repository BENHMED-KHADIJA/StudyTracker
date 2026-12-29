import { useRef, useState } from 'react'
import ConfirmDeleteModal from '../../../components/common/ConfirmDeleteModal.jsx'
import { removeChaptersAndTitles } from '../../../utils/chapterUtils.js'

const titleKey = (ci, ti) => `${ci}:${ti}`

/**
 * Persistent empty fillable row: click, type text, press Enter to create.
 * The row clears itself and stays ready for the next entry.
 */
function AddRow({ placeholder, ariaLabel, onAdd, strong = false, inputRef }) {
  const [value, setValue] = useState('')
  const localRef = useRef(null)
  const ref = inputRef || localRef

  return (
    <div className={`ec-add-row ${strong ? 'is-strong' : ''}`}>
      <input
        ref={ref}
        type="text"
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        enterKeyHint="done"
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            const text = value.trim()
            if (!text) return
            onAdd(text)
            setValue('')
          } else if (e.key === 'Escape') {
            setValue('')
            ref.current?.blur()
          }
        }}
      />
      <kbd aria-hidden="true">↵</kbd>
    </div>
  )
}

/**
 * ChapterEditor — renders a course's chapters and their titles.
 *
 * - Always-visible empty fillable rows let users type + Enter to create
 *   chapters and titles back-to-back without clicking "+ Add" buttons.
 * - Select mode lets users pick one or multiple chapters and/or titles and
 *   confirm deletion in a modal popup.
 */
export default function ChapterEditor({
  course,
  onAddChapter,
  onUpdateChapter,
  onRemoveChapter,
  onAddTitle,
  onUpdateTitle,
  onRemoveTitle,
  onRemoveItems,
  onUpdateCourse,
}) {
  const chapters = course.chapters || []

  const titleAddRefs = useRef({})
  const [selectMode, setSelectMode] = useState(false)
  const [selectedChapters, setSelectedChapters] = useState(() => new Set())
  const [selectedTitles, setSelectedTitles] = useState(() => new Set())
  const [confirmOpen, setConfirmOpen] = useState(false)

  const totalTitles = chapters.reduce((s, ch) => s + (ch.titles?.length || 0), 0)
  const doneTitles  = chapters.reduce((s, ch) => s + (ch.titles || []).filter((t) => t.done).length, 0)
  const pct         = totalTitles ? Math.round((doneTitles / totalTitles) * 100) : 0

  // Individual titles selected whose parent chapter is NOT already selected
  const standaloneTitleRefs = Array.from(selectedTitles)
    .map((key) => {
      const [ci, ti] = key.split(':').map(Number)
      return { chapterIndex: ci, titleIndex: ti }
    })
    .filter(({ chapterIndex, titleIndex }) =>
      !selectedChapters.has(chapterIndex) &&
      chapters[chapterIndex]?.titles?.[titleIndex] !== undefined
    )

  const validSelectedChapters = Array.from(selectedChapters)
    .filter((ci) => chapters[ci] !== undefined)
    .sort((a, b) => a - b)

  const selectedCount = validSelectedChapters.length + standaloneTitleRefs.length
  const allChaptersSelected = chapters.length > 0 && validSelectedChapters.length === chapters.length

  const exitSelectMode = () => {
    setSelectMode(false)
    setSelectedChapters(new Set())
    setSelectedTitles(new Set())
    setConfirmOpen(false)
  }

  const toggleChapter = (ci) => {
    setSelectedChapters((prev) => {
      const next = new Set(prev)
      if (next.has(ci)) {
        next.delete(ci)
      } else {
        next.add(ci)
        // Clear individual title picks inside this chapter to keep counts exact
        setSelectedTitles((prevTitles) => {
          const nextTitles = new Set(prevTitles)
          for (const k of prevTitles) {
            if (k.startsWith(`${ci}:`)) nextTitles.delete(k)
          }
          return nextTitles
        })
      }
      return next
    })
  }

  const toggleTitle = (ci, ti) => {
    if (selectedChapters.has(ci)) return
    const key = titleKey(ci, ti)
    setSelectedTitles((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (allChaptersSelected) {
      setSelectedChapters(new Set())
      setSelectedTitles(new Set())
    } else {
      setSelectedChapters(new Set(chapters.map((_, ci) => ci)))
      setSelectedTitles(new Set())
    }
  }

  const toggleChapterDone = (ci) => {
    const titles = chapters[ci]?.titles || []
    if (titles.length === 0) return
    const nextDone = !titles.every((t) => t.done)
    if (onUpdateCourse) {
      const nextChapters = chapters.map((ch, idx) =>
        idx === ci ? { ...ch, titles: titles.map((t) => ({ ...t, done: nextDone })) } : ch
      )
      onUpdateCourse(course.id, 'chapters', nextChapters)
    } else {
      titles.forEach((_, ti) => onUpdateTitle(course.id, ci, ti, { done: nextDone }))
    }
  }

  const handleConfirmDelete = () => {
    if (onRemoveItems) {
      onRemoveItems(course.id, validSelectedChapters, standaloneTitleRefs)
    } else if (onUpdateCourse) {
      onUpdateCourse(course.id, 'chapters', removeChaptersAndTitles(chapters, validSelectedChapters, standaloneTitleRefs))
    } else {
      // Fallback: delete in descending index order so indices stay valid
      const titlesDesc = [...standaloneTitleRefs].sort(
        (a, b) => b.chapterIndex - a.chapterIndex || b.titleIndex - a.titleIndex
      )
      titlesDesc.forEach(({ chapterIndex, titleIndex }) => onRemoveTitle?.(course.id, chapterIndex, titleIndex))
      const chaptersDesc = [...validSelectedChapters].sort((a, b) => b - a)
      chaptersDesc.forEach((ci) => onRemoveChapter?.(course.id, ci))
    }
    exitSelectMode()
  }

  // Build confirmation dialog summary
  const chCount = validSelectedChapters.length
  const tCount = standaloneTitleRefs.length
  const hasTitlesInsideSelectedChapters = validSelectedChapters.some(
    (ci) => (chapters[ci]?.titles?.length || 0) > 0
  )

  const modalTitleParts = []
  if (chCount > 0) modalTitleParts.push(`${chCount} chapter${chCount !== 1 ? 's' : ''}`)
  if (tCount > 0) modalTitleParts.push(`${tCount} title${tCount !== 1 ? 's' : ''}`)
  const modalTitle = `Delete ${modalTitleParts.join(' and ')}?`

  const previewItems = [
    ...validSelectedChapters.map((ci) => {
      const ch = chapters[ci]
      const count = ch?.titles?.length || 0
      const label = ch?.title?.trim() || `Chapter ${ci + 1}`
      return count > 0 ? `Chapter: ${label} (${count} title${count !== 1 ? 's' : ''})` : `Chapter: ${label}`
    }),
    ...standaloneTitleRefs.map(({ chapterIndex, titleIndex }) => {
      const text = chapters[chapterIndex]?.titles?.[titleIndex]?.text?.trim() || 'Untitled'
      return `Title: ${text}`
    }),
  ]

  const modalNote = hasTitlesInsideSelectedChapters
    ? 'All titles inside the selected chapters will also be removed. This action cannot be undone.'
    : 'This action cannot be undone.'

  return (
    <div className="ec-syllabus">
      {/* Header */}
      <div className="ec-syllabus-head">
        <span className="ec-syllabus-title">Chapters</span>
        <div className="ec-syllabus-head-right">
          <span className="ec-syllabus-pct">{doneTitles} of {totalTitles} complete</span>
          {chapters.length > 0 && (
            <button
              type="button"
              className={`ec-select-btn ${selectMode ? 'active' : ''}`}
              onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
              aria-pressed={selectMode}
            >
              {selectMode ? 'Cancel' : 'Select'}
            </button>
          )}
        </div>
      </div>

      {/* Overall progress bar */}
      <div className="ec-syl-track">
        <div className="ec-syl-track-fill" style={{ width: `${pct}%` }} />
      </div>

      {/* Multi-select action bar */}
      {selectMode && (
        <div className="ec-selection-bar" role="region" aria-label="Selection actions">
          <span className="ec-selection-count">
            {selectedCount} selected
          </span>
          <div className="ec-selection-actions">
            <button
              type="button"
              className="ec-link"
              onClick={toggleSelectAll}
            >
              {allChaptersSelected ? 'Deselect all' : 'Select all'}
            </button>
            <button
              type="button"
              className="btn-danger btn-danger-sm"
              disabled={selectedCount === 0}
              onClick={() => setConfirmOpen(true)}
            >
              Delete{selectedCount > 0 ? ` (${selectedCount})` : ''}
            </button>
          </div>
        </div>
      )}

      {/* Chapter list */}
      {chapters.map((chapter, ci) => {
        const chDone  = (chapter.titles || []).filter((t) => t.done).length
        const chTotal = (chapter.titles || []).length
        const chCompleted = chTotal > 0 && chDone === chTotal
        const chSelected = selectedChapters.has(ci)

        return (
          <div className={`ec-group ${chCompleted ? 'is-done' : ''} ${chSelected ? 'is-selected' : ''}`} key={ci}>

            {/* Chapter heading row */}
            <div
              className={`ec-heading-row ${selectMode ? 'is-selectable' : ''}`}
              onClick={selectMode ? () => toggleChapter(ci) : undefined}
            >
              {selectMode ? (
                <input
                  type="checkbox"
                  className="ec-select-check"
                  checked={chSelected}
                  onChange={() => toggleChapter(ci)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Select chapter ${chapter.title || ci + 1}`}
                />
              ) : (
                <button
                  type="button"
                  className={`ec-chapter-check ${chCompleted ? 'done' : ''}`}
                  disabled={chTotal === 0}
                  onClick={() => toggleChapterDone(ci)}
                  aria-label={
                    chTotal === 0
                      ? 'Add titles to complete chapter'
                      : chCompleted
                      ? 'Mark chapter incomplete'
                      : 'Mark all titles in chapter complete'
                  }
                  title={
                    chTotal === 0
                      ? 'Add titles to complete this chapter'
                      : chCompleted
                      ? 'All titles done — click to mark incomplete'
                      : 'Click to mark all titles done'
                  }
                >
                  {chCompleted ? '✓' : ''}
                </button>
              )}
              <input
                className="ec-heading-input"
                value={chapter.title}
                placeholder={`Chapter ${ci + 1}`}
                aria-label="Chapter name"
                readOnly={selectMode}
                onChange={(e) => onUpdateChapter(course.id, ci, e.target.value)}
                onKeyDown={(e) => {
                  if (!selectMode && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    titleAddRefs.current[ci]?.focus()
                  }
                }}
              />
              {chTotal > 0 && (
                <span className="ec-heading-count">{chDone}/{chTotal}</span>
              )}
            </div>

            {/* Title rows */}
            <ul className="ec-topic-list">
              {(chapter.titles || []).map((title, ti) => {
                const tSelected = chSelected || selectedTitles.has(titleKey(ci, ti))
                return (
                  <li
                    key={ti}
                    className={`ec-topic-row ${title.done ? 'done' : ''} ${selectMode ? 'is-selectable' : ''} ${tSelected ? 'is-selected' : ''} ${chSelected ? 'is-inherited' : ''}`}
                    onClick={selectMode && !chSelected ? () => toggleTitle(ci, ti) : undefined}
                  >
                    {selectMode ? (
                      <input
                        type="checkbox"
                        className="ec-select-check"
                        checked={tSelected}
                        disabled={chSelected}
                        onChange={() => toggleTitle(ci, ti)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Select title ${title.text || ti + 1}`}
                      />
                    ) : (
                      <button
                        type="button"
                        className="ec-topic-check"
                        onClick={() => onUpdateTitle(course.id, ci, ti, { done: !title.done })}
                        aria-label={title.done ? 'Mark incomplete' : 'Mark complete'}
                      >
                        {title.done ? '✓' : ''}
                      </button>
                    )}
                    <input
                      className="ec-topic-input"
                      value={title.text}
                      placeholder="Title name…"
                      readOnly={selectMode}
                      onChange={(e) => onUpdateTitle(course.id, ci, ti, { text: e.target.value })}
                    />
                  </li>
                )
              })}
            </ul>

            {/* Always-visible empty fillable space for a new title */}
            {!selectMode && (
              <AddRow
                inputRef={(el) => { titleAddRefs.current[ci] = el }}
                placeholder={
                  chTotal === 0
                    ? 'Add your first title — type and press Enter…'
                    : 'Add title — type and press Enter…'
                }
                ariaLabel={`New title in ${chapter.title || `chapter ${ci + 1}`}`}
                onAdd={(text) => onAddTitle(course.id, ci, text)}
              />
            )}
          </div>
        )
      })}

      {/* Always-visible empty fillable space for a new chapter */}
      {!selectMode && (
        <AddRow
          strong
          placeholder={
            chapters.length === 0
              ? 'Chapter 1 — type and press Enter…'
              : 'Add chapter — type and press Enter…'
          }
          ariaLabel="New chapter"
          onAdd={(text) => onAddChapter(course.id, text)}
        />
      )}

      {/* Confirmation popup */}
      {confirmOpen && (
        <ConfirmDeleteModal
          title={modalTitle}
          description={`Are you sure you want to delete the selected item${selectedCount !== 1 ? 's' : ''} from "${course.name || 'this course'}"?`}
          items={previewItems}
          note={modalNote}
          confirmLabel={`Delete (${selectedCount})`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </div>
  )
}
