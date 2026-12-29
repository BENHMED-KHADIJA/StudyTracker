import { useState, useMemo } from 'react'
import PageHeading from '../../components/common/PageHeading.jsx'
import TaskRow from './components/TaskRow.jsx'
import './tasks.css'

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 }

export default function Tasks({
  tasks,
  courses,
  overdueTasks,
  upcomingTasks,
  onAdd,
  onToggle,
  onUpdate,
  onRemove,
}) {
  const [showForm, setShowForm] = useState(false)
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterCourse, setFilterCourse] = useState('all')

  // New task form state
  const [form, setForm] = useState({
    title: '',
    courseId: '',
    dueDate: '',
    priority: 'medium',
    notes: '',
  })

  const handleAdd = (e) => {
    e.preventDefault()
    if (!form.title.trim()) return
    onAdd(form)
    setForm({ title: '', courseId: '', dueDate: '', priority: 'medium', notes: '' })
    setShowForm(false)
  }

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => {
        if (filterStatus === 'done' && !t.done) return false
        if (filterStatus === 'pending' && t.done) return false
        if (filterCourse !== 'all' && String(t.courseId) !== filterCourse) return false
        return true
      })
      .sort((a, b) => {
        // Sort by done, then priority, then dueDate
        if (a.done !== b.done) return a.done ? 1 : -1
        const pa = PRIORITY_ORDER[a.priority] ?? 2
        const pb = PRIORITY_ORDER[b.priority] ?? 2
        if (pa !== pb) return pa - pb
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate)
        if (a.dueDate) return -1
        if (b.dueDate) return 1
        return 0
      })
  }, [tasks, filterStatus, filterCourse])

  return (
    <>
      <PageHeading
        title="Tasks"
        description="Track assignments, exams, and study goals. Click a title to edit it inline."
        action="+ Add task"
        onAction={() => setShowForm(true)}
      />

      {/* Overdue alert */}
      {overdueTasks.length > 0 && (
        <section className="tasks-overdue-alert">
          <span>⚠️ {overdueTasks.length} overdue task{overdueTasks.length > 1 ? 's' : ''} need attention</span>
          <ul>
            {overdueTasks.map((t) => (
              <li key={t.id}>{t.title} <span className="deadline-date">· {t.dueDate}</span></li>
            ))}
          </ul>
        </section>
      )}

      {/* Add task form */}
      {showForm && (
        <section className="tasks-add-form">
          <h3>New task</h3>
          <form onSubmit={handleAdd}>
            <div className="task-form-row">
              <label>
                Title *
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Finish chapter 3 exercises"
                  autoFocus
                  required
                />
              </label>
              <label>
                Due date
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </label>
              <label>
                Priority
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                >
                  <option value="high">🔴 High</option>
                  <option value="medium">🟡 Medium</option>
                  <option value="low">🟢 Low</option>
                </select>
              </label>
              <label>
                Course
                <select
                  value={form.courseId}
                  onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                >
                  <option value="">No course</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Notes
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional notes or description…"
                rows={2}
              />
            </label>
            <div className="task-form-actions">
              <button type="button" className="cancel" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="add-btn">Add task</button>
            </div>
          </form>
        </section>
      )}

      {/* Filter bar */}
      <div className="tasks-filter-bar">
        <div className="schedule-filters">
          {['all', 'pending', 'done'].map((s) => (
            <button
              key={s}
              className={`filter-chip ${filterStatus === s ? 'active' : ''}`}
              onClick={() => setFilterStatus(s)}
            >
              {s === 'all' ? 'All' : s === 'pending' ? '○ Pending' : '✓ Done'}
            </button>
          ))}
          <span className="filter-sep" />
          <button
            className={`filter-chip ${filterCourse === 'all' ? 'active' : ''}`}
            onClick={() => setFilterCourse('all')}
          >
            All courses
          </button>
          {courses.map((c) => (
            <button
              key={c.id}
              className={`filter-chip ${filterCourse === String(c.id) ? 'active' : ''}`}
              onClick={() => setFilterCourse(String(c.id))}
            >
              {c.icon} {c.name}
            </button>
          ))}
        </div>
        <span className="tasks-count">{filtered.length} task{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Task list */}
      <section className="tasks-list">
        {filtered.length === 0 ? (
          <p className="empty-state">
            {tasks.length === 0
              ? 'No tasks yet. Add your first deadline or assignment.'
              : 'No tasks match the current filter.'}
          </p>
        ) : (
          filtered.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              courses={courses}
              onToggle={onToggle}
              onUpdate={onUpdate}
              onRemove={onRemove}
            />
          ))
        )}
      </section>
    </>
  )
}
