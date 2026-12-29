import { useCallback, useMemo, useRef, useState } from 'react'
import { usePersistentState } from './usePersistentState.js'
import { initialSessions } from '../data/initialData.js'
import { addDays, dateKey, startOfWeek, timeFromPosition } from '../utils/dateUtils.js'
import { api, isObjectId, toBackendBlock, toFrontendBlock } from '../lib/api.js'

/**
 * Manages all schedule blocks: loading, creating, editing, moving, and completing.
 * Syncs with /api/schedule when `authToken` is present.
 */
export function useSessions(courses = [], authToken = null) {
  const [sessions, setSessions] = usePersistentState('rhythm-sessions-v2', initialSessions)
  const [completed, setCompleted] = usePersistentState('rhythm-completed', [])
  const [weekOffset, setWeekOffset] = usePersistentState('rhythm-week-offset', 0)
  const [modal, setModal] = useState(null)

  const tokenRef = useRef(authToken)
  tokenRef.current = authToken
  const completedRef = useRef(completed)
  completedRef.current = completed

  const replaceSessions = useCallback((nextSessions, nextCompleted) => {
    setSessions(nextSessions)
    setCompleted(nextCompleted)
  }, [setSessions, setCompleted])

  // 7 days of the currently viewed week (Monday to Sunday)
  const weekDates = useMemo(() => {
    const monday = startOfWeek()
    return Array.from({ length: 7 }, (_, i) => addDays(monday, weekOffset * 7 + i))
  }, [weekOffset])

  // Study blocks (excluding breaks)
  const studySessions = sessions.filter((s) => s.kind !== 'break')

  // Total completed focus minutes
  const focusMinutes = sessions
    .filter((s) => completed.includes(s.id) && s.kind !== 'break')
    .reduce((total, s) => total + (Number(s.length) || 0), 0)

  // Overall study completion percentage
  const completedStudyCount = studySessions.filter((s) => completed.includes(s.id)).length
  const completion = studySessions.length
    ? Math.round((completedStudyCount / studySessions.length) * 100)
    : 0

  const currentTimeKey = () => {
    const now = new Date()
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  }

  // Open modal to add a new study or break block (defaults to today at the current time)
  const openNewBlock = (date = dateKey(new Date()), kind = 'study') => {
    setModal({
      title: '',
      time: currentTimeKey(),
      length: kind === 'break' ? 15 : 30,
      date,
      courseId: kind === 'break' ? '' : courses[0]?.id ?? '',
      kind,
    })
  }

  // Save new or edited block; optional `doneOverride` marks new blocks complete atomically.
  const saveBlock = (block, doneOverride) => {
    const linkedCourse = block.kind !== 'break'
      ? courses.find((c) => block.courseId !== '' && block.courseId != null && String(c.id) === String(block.courseId))
      : null
    const fallbackTitle = block.kind === 'break'
      ? 'Break'
      : linkedCourse?.name?.trim() || 'Study block'
    const normalized = {
      ...block,
      title: String(block.title || '').trim() || fallbackTitle,
      time: block.time || currentTimeKey(),
      date: block.date || dateKey(new Date()),
      type: block.kind === 'break' ? 'break' : block.type || 'focus',
    }
    const isExisting = normalized.id !== undefined && normalized.id !== null
    const token = tokenRef.current

    if (token) {
      if (isExisting && isObjectId(String(normalized.id))) {
        const id = String(normalized.id)
        const done = typeof doneOverride === 'boolean' ? doneOverride : completedRef.current.includes(normalized.id)
        setSessions((prev) => prev.map((s) => (String(s.id) === id ? normalized : s)))
        if (doneOverride === true) {
          setCompleted((prev) => (prev.includes(id) ? prev : [...prev, id]))
        }
        api.updateBlock(id, toBackendBlock(normalized, done), token).catch((err) => {
          console.error('Failed to update block on backend:', err)
        })
        return
      }

      api.createBlock(normalized, doneOverride === true, token)
        .then((doc) => {
          const saved = toFrontendBlock(doc)
          setSessions((prev) => [...prev, saved])
          if (saved.done) {
            setCompleted((prev) => (prev.includes(saved.id) ? prev : [...prev, saved.id]))
          }
        })
        .catch((err) => {
          console.error('Failed to create block on backend:', err)
          const fallback = { ...normalized, id: normalized.id ?? Date.now() }
          setSessions((prev) => [...prev, fallback])
          if (doneOverride === true) {
            setCompleted((prev) => (prev.includes(fallback.id) ? prev : [...prev, fallback.id]))
          }
        })
      return
    }

    const newBlock = {
      ...normalized,
      id: normalized.id ?? Date.now(),
    }

    setSessions((prev) => {
      const exists = prev.some((s) => s.id === newBlock.id)
      return exists
        ? prev.map((s) => (s.id === newBlock.id ? newBlock : s))
        : [...prev, newBlock]
    })
    if (doneOverride === true) {
      setCompleted((prev) => (prev.includes(newBlock.id) ? prev : [...prev, newBlock.id]))
    }
  }

  // Delete one or multiple blocks and their completed status
  const removeBlocks = (ids = []) => {
    const keys = new Set(ids.map((id) => String(id)))
    if (keys.size === 0) return
    setSessions((prev) => prev.filter((s) => !keys.has(String(s.id))))
    setCompleted((prev) => prev.filter((item) => !keys.has(String(item))))
    const token = tokenRef.current
    if (token) {
      keys.forEach((key) => {
        if (isObjectId(key)) {
          api.deleteBlock(key, token).catch((err) => {
            console.error('Failed to delete block on backend:', err)
          })
        }
      })
    }
  }

  const removeBlock = (id) => {
    removeBlocks([id])
  }

  // Move a block to a new day and start time.
  // `time` is an "HH:MM" string (a legacy pixel number is still accepted).
  const moveBlock = (id, date, time) => {
    const newTime = typeof time === 'number' ? timeFromPosition(time) : time
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, date, time: newTime } : s))
    )
    const token = tokenRef.current
    if (token && isObjectId(String(id))) {
      api.updateBlock(String(id), { date, time: newTime, startTime: newTime }, token).catch((err) => {
        console.error('Failed to move block on backend:', err)
      })
    }
  }

  // Toggle block completed / incomplete
  const toggleComplete = (id) => {
    const nextDone = !completedRef.current.includes(id)
    setCompleted((prev) =>
      nextDone ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)
    )
    const token = tokenRef.current
    if (token && isObjectId(String(id))) {
      api.updateBlock(String(id), { done: nextDone }, token).catch((err) => {
        console.error('Failed to toggle block completion on backend:', err)
      })
    }
  }

  // Idempotently mark a block as completed (safe for auto-logged Pomodoro blocks)
  const markComplete = (id) => {
    setCompleted((prev) => (prev.includes(id) ? prev : [...prev, id]))
    const token = tokenRef.current
    if (token && isObjectId(String(id))) {
      api.updateBlock(String(id), { done: true }, token).catch((err) => {
        console.error('Failed to mark block complete on backend:', err)
      })
    }
  }

  // Records a completed Pomodoro session in the /api/sessions collection too
  const logCompletedSession = ({ courseId, duration, type = 'pomodoro', notes = '' }) => {
    const token = tokenRef.current
    if (!token) return
    const endTime = new Date()
    const startTime = new Date(endTime.getTime() - (Number(duration) || 0) * 60000)
    api.createSession({
      course: isObjectId(String(courseId)) ? String(courseId) : null,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      duration: Number(duration) || 0,
      type,
      notes,
    }, token).catch((err) => {
      console.error('Failed to log session on backend:', err)
    })
  }

  const closeModal = () => setModal(null)

  return {
    sessions,
    completed,
    replaceSessions,
    weekOffset,
    setWeekOffset,
    weekDates,
    focusMinutes,
    completion,
    modal,
    setModal,
    openNewBlock,
    saveBlock,
    removeBlock,
    removeBlocks,
    moveBlock,
    toggleComplete,
    markComplete,
    logCompletedSession,
    closeModal,
  }
}
