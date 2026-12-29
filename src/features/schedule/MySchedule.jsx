import { useMemo, useState } from 'react'
import PageHeading from '../../components/common/PageHeading.jsx'
import ConfirmDeleteModal from '../../components/common/ConfirmDeleteModal.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import SessionRow from './components/SessionRow.jsx'

export default function MySchedule({
  sessions,
  completed,
  onToggle,
  onRemove,
  onRemoveMany,
  onEdit,
  onAdd,
}) {
  const [search, setSearch] = useState('')
  const [filterKind, setFilterKind] = usePersistentState('rhythm-schedule-filter-kind', 'all') // 'all' | 'study' | 'break'
  const [filterStatus, setFilterStatus] = usePersistentState('rhythm-schedule-filter-status', 'all') // 'all' | 'pending' | 'done'
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [confirmOpen, setConfirmOpen] = useState(false)

  const sortedFiltered = useMemo(() => {
    return [...sessions]
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
      .filter((s) => {
        if (search && !(s.title || '').toLowerCase().includes(search.toLowerCase())) return false
        if (filterKind !== 'all' && (s.kind || 'study') !== filterKind) return false
        if (filterStatus === 'done' && !completed.includes(s.id)) return false
        if (filterStatus === 'pending' && completed.includes(s.id)) return false
        return true
      })
  }, [sessions, completed, search, filterKind, filterStatus])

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

  const validSelected = sessions.filter((s) => selectedIds.has(String(s.id)))
  const selectedCount = validSelected.length
  const visibleIds = sortedFiltered.map((s) => String(s.id))
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id))

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        visibleIds.forEach((id) => next.delete(id))
        return next
      })
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        visibleIds.forEach((id) => next.add(id))
        return next
      })
    }
  }

  const handleConfirmDelete = () => {
    const ids = validSelected.map((s) => s.id)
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
        title="Schedule"
        description="Add sessions for any future date and update their time or duration whenever you need."
        action="+ Add study block"
        onAction={() => onAdd()}
      >
        {sessions.length > 0 && (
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

      {/* Filter / search bar */}
      <div className="schedule-toolbar">
        <input
          type="search"
          className="schedule-search"
          placeholder="Search sessions…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="schedule-filters">
          {['all', 'study', 'break'].map((k) => (
            <button
              key={k}
              type="button"
              className={`filter-chip ${filterKind === k ? 'active' : ''}`}
              aria-pressed={filterKind === k}
              onClick={() => setFilterKind(k)}
            >
              {k === 'all' ? 'All types' : k === 'study' ? '📖 Study' : '☕ Break'}
            </button>
          ))}
          <span className="filter-sep" />
          {['all', 'pending', 'done'].map((s) => (
            <button
              key={s}
              type="button"
              className={`filter-chip ${filterStatus === s ? 'active' : ''}`}
              aria-pressed={filterStatus === s}
              onClick={() => setFilterStatus(s)}
            >
              {s === 'all' ? 'All' : s === 'pending' ? '○ Pending' : '✓ Done'}
            </button>
          ))}
        </div>
      </div>

      {/* Multi-select action bar */}
      {selectMode && sessions.length > 0 && (
        <div className="ec-selection-bar ec-courses-selection-bar" role="region" aria-label="Session selection actions">
          <span className="ec-selection-count">{selectedCount} selected</span>
          <div className="ec-selection-actions">
            <button
              type="button"
              className="ec-link"
              onClick={toggleSelectAll}
              disabled={visibleIds.length === 0}
            >
              {allVisibleSelected ? 'Deselect all' : 'Select all'}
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

      <section className="schedule-list">
        {sortedFiltered.map((session) => (
          <SessionRow
            key={session.id}
            session={session}
            complete={completed.includes(session.id)}
            selectMode={selectMode}
            selected={selectedIds.has(String(session.id))}
            onToggleSelect={toggleSelect}
            onToggle={() => onToggle(session.id)}
            onEdit={() => onEdit(session)}
          />
        ))}

        {!sortedFiltered.length && (
          <p className="empty-state schedule-empty">
            {sessions.length === 0
              ? 'No study blocks yet. Start with a short session.'
              : 'No sessions match your filter.'}
          </p>
        )}
      </section>

      {confirmOpen && (
        <ConfirmDeleteModal
          title={`Delete ${selectedCount} session${selectedCount !== 1 ? 's' : ''}?`}
          description={`Are you sure you want to delete the selected session${selectedCount !== 1 ? 's' : ''}?`}
          items={validSelected.map((s) => `${s.title?.trim() || 'Untitled session'} (${s.date} · ${s.time})`)}
          note="This action cannot be undone."
          confirmLabel={`Delete (${selectedCount})`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </>
  )
}
