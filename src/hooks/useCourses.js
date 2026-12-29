import { useCallback, useEffect, useRef } from 'react'
import { usePersistentState } from './usePersistentState.js'
import { initialCourses } from '../data/initialData.js'
import { api, isObjectId, toFrontendCourse } from '../lib/api.js'
import { removeChaptersAndTitles } from '../utils/chapterUtils.js'

/**
 * Manages courses. Each course has chapters[], each chapter has titles[].
 * Shape: { id, icon, color, name, goal, chapters: [{ title, titles: [{ text, done }] }] }
 * Syncs with the Express/MongoDB backend when `authToken` is present.
 */
export function useCourses(authToken = null) {
  const [courses, setCourses] = usePersistentState('rhythm-courses', initialCourses)
  const timersRef = useRef(new Map())
  const tokenRef = useRef(authToken)
  tokenRef.current = authToken

  useEffect(() => () => {
    timersRef.current.forEach((t) => clearTimeout(t))
    timersRef.current.clear()
  }, [])

  const scheduleSync = useCallback((course) => {
    const token = tokenRef.current
    if (!token || !course || !isObjectId(String(course.id))) return
    const id = String(course.id)
    const existing = timersRef.current.get(id)
    if (existing) clearTimeout(existing)
    const timer = setTimeout(() => {
      timersRef.current.delete(id)
      api.updateCourse(id, course, token).catch((err) => {
        console.error('Failed to sync course update:', err)
      })
    }, 350)
    timersRef.current.set(id, timer)
  }, [])

  const replaceCourses = useCallback((nextCourses) => {
    timersRef.current.forEach((t) => clearTimeout(t))
    timersRef.current.clear()
    setCourses(nextCourses)
  }, [setCourses])

  const mutateCourse = useCallback((courseId, updater) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (String(c.id) !== String(courseId)) return c
        const next = updater(c)
        scheduleSync(next)
        return next
      })
    )
  }, [setCourses, scheduleSync])

  const addCourse = () => {
    const draft = {
      name: 'New learning course',
      goal: 'Describe your learning goal',
      icon: '✦',
      color: 'mint',
      chapters: [],
      progress: 0,
    }
    const token = tokenRef.current
    if (token) {
      api.createCourse(draft, token)
        .then((doc) => {
          setCourses((prev) => [...prev, toFrontendCourse(doc)])
        })
        .catch((err) => {
          console.error('Failed to create course on backend:', err)
          setCourses((prev) => [...prev, { id: Date.now(), ...draft }])
        })
      return
    }
    setCourses((prev) => [...prev, { id: Date.now(), ...draft }])
  }

  const updateCourse = (id, field, value) => {
    mutateCourse(id, (course) => {
      const sanitizedValue =
        field === 'progress' ? Math.max(0, Math.min(100, Number(value))) : value
      return { ...course, [field]: sanitizedValue }
    })
  }

  // ── Chapter helpers ──────────────────────────────────────────────

  const addChapter = (courseId, chapterTitle = 'New Chapter') => {
    mutateCourse(courseId, (c) => ({
      ...c,
      chapters: [...(c.chapters || []), { title: chapterTitle, titles: [] }],
    }))
  }

  const updateChapter = (courseId, chapterIdx, newTitle) => {
    mutateCourse(courseId, (c) => ({
      ...c,
      chapters: c.chapters.map((ch, i) =>
        i === chapterIdx ? { ...ch, title: newTitle } : ch
      ),
    }))
  }

  const removeChapter = (courseId, chapterIdx) => {
    mutateCourse(courseId, (c) => ({
      ...c,
      chapters: c.chapters.filter((_, i) => i !== chapterIdx),
    }))
  }

  // ── Title helpers ────────────────────────────────────────────────

  const addTitle = (courseId, chapterIdx, text = '') => {
    mutateCourse(courseId, (c) => ({
      ...c,
      chapters: c.chapters.map((ch, i) =>
        i === chapterIdx
          ? { ...ch, titles: [...(ch.titles || []), { text, done: false }] }
          : ch
      ),
    }))
  }

  const updateTitle = (courseId, chapterIdx, titleIdx, patch) => {
    mutateCourse(courseId, (c) => ({
      ...c,
      chapters: c.chapters.map((ch, ci) => {
        if (ci !== chapterIdx) return ch
        return {
          ...ch,
          titles: ch.titles.map((t, ti) => (ti === titleIdx ? { ...t, ...patch } : t)),
        }
      }),
    }))
  }

  const removeTitle = (courseId, chapterIdx, titleIdx) => {
    mutateCourse(courseId, (c) => ({
      ...c,
      chapters: c.chapters.map((ch, ci) => {
        if (ci !== chapterIdx) return ch
        return { ...ch, titles: ch.titles.filter((_, ti) => ti !== titleIdx) }
      }),
    }))
  }

  const removeChapterItems = (courseId, chapterIndices = [], titleRefs = []) => {
    if ((!chapterIndices || chapterIndices.length === 0) && (!titleRefs || titleRefs.length === 0)) return
    mutateCourse(courseId, (c) => ({
      ...c,
      chapters: removeChaptersAndTitles(c.chapters, chapterIndices, titleRefs),
    }))
  }

  const removeCourse = (id) => {
    removeCourses([id])
  }

  const removeCourses = (ids = []) => {
    const keys = new Set(ids.map((id) => String(id)))
    if (keys.size === 0) return
    keys.forEach((key) => {
      const pending = timersRef.current.get(key)
      if (pending) {
        clearTimeout(pending)
        timersRef.current.delete(key)
      }
    })
    setCourses((prev) => prev.filter((course) => !keys.has(String(course.id))))
    const token = tokenRef.current
    if (token) {
      keys.forEach((key) => {
        if (isObjectId(key)) {
          api.deleteCourse(key, token).catch((err) => {
            console.error('Failed to delete course on backend:', err)
          })
        }
      })
    }
  }

  return {
    courses,
    replaceCourses,
    addCourse, updateCourse, removeCourse, removeCourses,
    addChapter, updateChapter, removeChapter,
    addTitle, updateTitle, removeTitle,
    removeChapterItems,
  }
}
