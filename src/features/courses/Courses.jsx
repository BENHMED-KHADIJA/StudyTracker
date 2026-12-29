import { useState } from 'react'
import PageHeading from '../../components/common/PageHeading.jsx'
import ConfirmDeleteModal from '../../components/common/ConfirmDeleteModal.jsx'
import EditableCourseCard from './components/EditableCourseCard.jsx'

export default function Courses({
  courses,
  sessions,
  completed,
  onAdd,
  onUpdate,
  onRemove,
  onRemoveMany,
  onAddChapter,
  onUpdateChapter,
  onRemoveChapter,
  onAddTitle,
  onUpdateTitle,
  onRemoveTitle,
  onRemoveItems,
}) {
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [confirmOpen, setConfirmOpen] = useState(false)

  const handleAdd = () => {
    onAdd()
  }

  const exitSelectMode = () => {
    setSelectMode(false)
    setSelectedIds(new Set())
    setConfirmOpen(false)
  }

  const toggleSelect = (id) => {
    const key = String(id)
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const validSelectedCourses = courses.filter((c) => selectedIds.has(String(c.id)))
  const selectedCount = validSelectedCourses.length
  const allSelected = courses.length > 0 && selectedCount === courses.length

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(courses.map((c) => String(c.id))))
    }
  }

  const handleConfirmDelete = () => {
    const ids = validSelectedCourses.map((c) => c.id)
    if (ids.length === 0) {
      exitSelectMode()
      return
    }
    if (onRemoveMany) {
      onRemoveMany(ids)
    } else {
      ids.forEach((id) => onRemove?.(id))
    }
    exitSelectMode()
  }

  return (
    <>
      <PageHeading
        title="Courses"
        description="Track every subject — name, objective, chapters, and titles — all in one place."
        action="+ New course"
        onAction={handleAdd}
      >
        {courses.length > 0 && (
          <button
            type="button"
            className={`ec-select-btn ec-select-btn-lg ${selectMode ? 'active' : ''}`}
            onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
            aria-pressed={selectMode}
          >
            {selectMode ? 'Cancel' : 'Select'}
          </button>
        )}
      </PageHeading>

      {/* Multi-select action bar for courses */}
      {selectMode && courses.length > 0 && (
        <div className="ec-selection-bar ec-courses-selection-bar" role="region" aria-label="Course selection actions">
          <span className="ec-selection-count">{selectedCount} selected</span>
          <div className="ec-selection-actions">
            <button
              type="button"
              className="ec-link"
              onClick={toggleSelectAll}
            >
              {allSelected ? 'Deselect all' : 'Select all'}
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

      {/* Empty / guide state */}
      {courses.length === 0 && (
        <section className="courses-empty">
          <div className="courses-empty-inner">
            <span className="courses-empty-icon">◎</span>
            <h3>No courses yet</h3>
            <p>Create your first course to link study sessions and track progress chapter by chapter.</p>
            <button className="add-btn" onClick={handleAdd}>+ Create first course</button>
          </div>
        </section>
      )}

      {/* Course cards */}
      <section className="editable-courses">
        {courses.map((course) => (
          <EditableCourseCard
            key={course.id}
            course={course}
            sessions={sessions}
            completed={completed}
            selectMode={selectMode}
            selected={selectedIds.has(String(course.id))}
            onToggleSelect={toggleSelect}
            onUpdate={onUpdate}
            onAddChapter={onAddChapter}
            onUpdateChapter={onUpdateChapter}
            onRemoveChapter={onRemoveChapter}
            onAddTitle={onAddTitle}
            onUpdateTitle={onUpdateTitle}
            onRemoveTitle={onRemoveTitle}
            onRemoveItems={onRemoveItems}
          />
        ))}
      </section>

      {/* Summary row */}
      {courses.length > 0 && (
        <div className="courses-summary">
          <span>{courses.length} course{courses.length !== 1 ? 's' : ''}</span>
          <span>·</span>
          <span>
            {sessions.filter((s) => s.kind !== 'break' && completed.includes(s.id)).length} sessions completed
          </span>
        </div>
      )}

      {/* Confirmation popup for deleting courses */}
      {confirmOpen && (
        <ConfirmDeleteModal
          title={`Delete ${selectedCount} course${selectedCount !== 1 ? 's' : ''}?`}
          description={`Are you sure you want to delete the selected course${selectedCount !== 1 ? 's' : ''}?`}
          items={validSelectedCourses.map((c) => c.name?.trim() || 'Untitled course')}
          note="All chapters and titles inside the selected courses will also be removed. This action cannot be undone."
          confirmLabel={`Delete (${selectedCount})`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </>
  )
}
