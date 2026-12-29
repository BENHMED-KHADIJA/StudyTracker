import { useCallback, useEffect, useRef } from 'react'
import { usePersistentState } from './usePersistentState.js'
import { api, isObjectId, toBackendTask, toFrontendTask } from '../lib/api.js'

/**
 * Manages tasks and deadlines.
 * Each task: { id, title, courseId, dueDate, priority, done, notes, createdAt }
 * Syncs with /api/tasks when `authToken` is present.
 */
export function useTasks(authToken = null) {
  const [tasks, setTasks] = usePersistentState('rhythm-tasks', [])
  const timersRef = useRef(new Map())
  const tokenRef = useRef(authToken)
  tokenRef.current = authToken

  useEffect(() => () => {
    timersRef.current.forEach((t) => clearTimeout(t))
    timersRef.current.clear()
  }, [])

  const scheduleSync = useCallback((task) => {
    const token = tokenRef.current
    if (!token || !task || !isObjectId(String(task.id))) return
    const id = String(task.id)
    const existing = timersRef.current.get(id)
    if (existing) clearTimeout(existing)
    const timer = setTimeout(() => {
      timersRef.current.delete(id)
      api.updateTask(id, toBackendTask(task), token).catch((err) => {
        console.error('Failed to sync task update:', err)
      })
    }, 300)
    timersRef.current.set(id, timer)
  }, [])

  const replaceTasks = useCallback((nextTasks) => {
    timersRef.current.forEach((t) => clearTimeout(t))
    timersRef.current.clear()
    setTasks(nextTasks)
  }, [setTasks])

  const addTask = (partial = {}) => {
    const draft = {
      title: 'New task',
      courseId: '',
      dueDate: '',
      priority: 'medium',
      done: false,
      notes: '',
      createdAt: new Date().toISOString(),
      ...partial,
    }
    const token = tokenRef.current
    if (token) {
      api.createTask(draft, token)
        .then((doc) => {
          setTasks((prev) => [...prev, toFrontendTask(doc)])
        })
        .catch((err) => {
          console.error('Failed to create task on backend:', err)
          setTasks((prev) => [...prev, { id: Date.now(), ...draft }])
        })
      return null
    }
    const newTask = { id: Date.now(), ...draft }
    setTasks((prev) => [...prev, newTask])
    return newTask.id
  }

  const updateTask = (id, field, value) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t
        const next = { ...t, [field]: value }
        scheduleSync(next)
        return next
      })
    )
  }

  const toggleTask = (id) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t
        const next = { ...t, done: !t.done }
        const token = tokenRef.current
        if (token && isObjectId(String(id))) {
          api.updateTask(String(id), { done: next.done }, token).catch((err) => {
            console.error('Failed to toggle task on backend:', err)
          })
        }
        return next
      })
    )
  }

  const removeTask = (id) => {
    const key = String(id)
    const pending = timersRef.current.get(key)
    if (pending) {
      clearTimeout(pending)
      timersRef.current.delete(key)
    }
    setTasks((prev) => prev.filter((t) => t.id !== id))
    const token = tokenRef.current
    if (token && isObjectId(key)) {
      api.deleteTask(key, token).catch((err) => {
        console.error('Failed to delete task on backend:', err)
      })
    }
  }

  // Computed helpers
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const overdueTasks = tasks.filter((t) => {
    if (t.done || !t.dueDate) return false
    const due = new Date(t.dueDate + 'T00:00:00')
    return due < today
  })

  const upcomingTasks = tasks
    .filter((t) => {
      if (t.done || !t.dueDate) return false
      const due = new Date(t.dueDate + 'T00:00:00')
      const diff = (due - today) / (1000 * 60 * 60 * 24)
      return diff >= 0 && diff <= 7
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  const tasksByCourse = (courseId) =>
    tasks.filter((t) => String(t.courseId) === String(courseId))

  return {
    tasks,
    replaceTasks,
    overdueTasks,
    upcomingTasks,
    tasksByCourse,
    addTask,
    updateTask,
    toggleTask,
    removeTask,
  }
}
