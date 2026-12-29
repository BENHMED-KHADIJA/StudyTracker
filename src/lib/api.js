const TOKEN_KEY = 'rhythm-auth-token'

const envBase =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_BACKEND_URL
    ? import.meta.env.VITE_BACKEND_URL
    : 'http://localhost:5000/api'

export const API_BASE = String(envBase).replace(/\/+$/, '')

export const isObjectId = (value) =>
  typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value)

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || null
  } catch {
    return null
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore storage errors
  }
}

const extractCourseId = (course) => {
  if (!course) return ''
  if (typeof course === 'string') return course
  return String(course.id || course._id || '')
}

const toDateKey = (value) => {
  if (!value) return ''
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

/* ── Mappers (Backend <-> Frontend shapes) ── */

export function toFrontendCourse(doc) {
  return {
    id: String(doc.id || doc._id),
    name: doc.name || '',
    goal: doc.goal || '',
    icon: doc.icon || '✦',
    color: doc.color || 'mint',
    progress: Number(doc.progress) || 0,
    chapters: Array.isArray(doc.chapters)
      ? doc.chapters.map((ch) => ({
          ...(ch._id || ch.id ? { _id: String(ch._id || ch.id) } : {}),
          title: String(ch.title || '').trim() || 'Untitled chapter',
          titles: Array.isArray(ch.titles)
            ? ch.titles.map((t) => ({
                ...(t._id || t.id ? { _id: String(t._id || t.id) } : {}),
                text: String(t.text || '').trim() || 'Untitled',
                done: Boolean(t.done),
              }))
            : [],
        }))
      : [],
  }
}

export function toBackendCourse(course) {
  return {
    name: String(course.name || '').trim() || 'Untitled course',
    goal: course.goal ?? '',
    icon: course.icon || '✦',
    color: course.color || 'mint',
    progress: Math.max(0, Math.min(100, Number(course.progress) || 0)),
    chapters: Array.isArray(course.chapters)
      ? course.chapters.map((ch) => ({
          ...(isObjectId(ch._id) ? { _id: ch._id } : {}),
          title: String(ch.title || '').trim() || 'Untitled chapter',
          titles: Array.isArray(ch.titles)
            ? ch.titles
                .filter((t) => String(t.text || '').trim() !== '')
                .map((t) => ({
                  ...(isObjectId(t._id) ? { _id: t._id } : {}),
                  text: String(t.text).trim(),
                  done: Boolean(t.done),
                }))
            : [],
        }))
      : [],
  }
}

export function toFrontendTask(doc) {
  return {
    id: String(doc.id || doc._id),
    title: doc.title || '',
    courseId: extractCourseId(doc.course),
    dueDate: toDateKey(doc.dueDate),
    priority: doc.priority || 'medium',
    done: Boolean(doc.done),
    notes: doc.notes || '',
    createdAt: doc.createdAt || new Date().toISOString(),
  }
}

export function toBackendTask(task) {
  return {
    title: String(task.title || '').trim() || 'Untitled task',
    course: isObjectId(task.courseId) ? task.courseId : null,
    dueDate: task.dueDate ? `${task.dueDate}T00:00:00.000Z` : null,
    priority: ['low', 'medium', 'high'].includes(task.priority) ? task.priority : 'medium',
    done: Boolean(task.done),
    notes: task.notes ?? '',
  }
}

export function toFrontendBlock(doc) {
  return {
    id: String(doc.id || doc._id),
    title: doc.title || '',
    date: doc.date || '',
    time: doc.time || doc.startTime || '19:00',
    length: Number(doc.length) || 30,
    kind: doc.kind === 'break' ? 'break' : 'study',
    type: doc.type || (doc.kind === 'break' ? 'break' : 'focus'),
    courseId: extractCourseId(doc.course),
    color: doc.color || '',
    notes: doc.notes || '',
    done: Boolean(doc.done),
    syllabusIndex: doc.syllabusIndex ?? '',
    syllabusIndices: Array.isArray(doc.syllabusIndices) ? doc.syllabusIndices : [],
  }
}

export function toBackendBlock(block, done) {
  const isBreak = block.kind === 'break'
  const payload = {
    title: String(block.title || '').trim() || (isBreak ? 'Break' : 'Study block'),
    course: !isBreak && isObjectId(block.courseId) ? block.courseId : null,
    date: block.date || '',
    time: block.time || '19:00',
    startTime: block.time || '19:00',
    length: Math.max(1, Math.round(Number(block.length) || 30)),
    kind: isBreak ? 'break' : 'study',
    type: isBreak ? 'break' : block.type || 'focus',
    color: block.color || '',
    notes: block.notes ?? '',
    recurring: false,
    syllabusIndex: isBreak ? '' : (block.syllabusIndex ?? ''),
    syllabusIndices: isBreak ? [] : (Array.isArray(block.syllabusIndices) ? block.syllabusIndices : []),
  }
  if (typeof done === 'boolean') payload.done = done
  else if (typeof block.done === 'boolean') payload.done = block.done
  return payload
}

/* ── HTTP helper ── */

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const authToken = token ?? getAuthToken()
  const headers = { 'Content-Type': 'application/json' }
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }

  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`)
    err.status = res.status
    err.data = data
    throw err
  }
  return data
}

/* ── Auth endpoints ── */
export const registerUser = (payload) =>
  apiRequest('/auth/register', { method: 'POST', body: payload, token: '' })
export const loginUser = (payload) =>
  apiRequest('/auth/login', { method: 'POST', body: payload, token: '' })
export const verifyEmailRequest = (payload) =>
  apiRequest('/auth/verify-email', { method: 'POST', body: payload, token: '' })
export const resendVerificationRequest = (email) =>
  apiRequest('/auth/resend-verification', { method: 'POST', body: { email }, token: '' })
export const fetchCurrentUser = (token) =>
  apiRequest('/auth/me', { token })

/* ── Resource endpoints ── */
export const api = {
  getCourses: (token) => apiRequest('/courses', { token }),
  createCourse: (course, token) => apiRequest('/courses', { method: 'POST', body: toBackendCourse(course), token }),
  updateCourse: (id, course, token) => apiRequest(`/courses/${id}`, { method: 'PUT', body: toBackendCourse(course), token }),
  deleteCourse: (id, token) => apiRequest(`/courses/${id}`, { method: 'DELETE', token }),

  getTasks: (token) => apiRequest('/tasks', { token }),
  createTask: (task, token) => apiRequest('/tasks', { method: 'POST', body: toBackendTask(task), token }),
  updateTask: (id, patch, token) => apiRequest(`/tasks/${id}`, { method: 'PUT', body: patch, token }),
  deleteTask: (id, token) => apiRequest(`/tasks/${id}`, { method: 'DELETE', token }),

  getBlocks: (token) => apiRequest('/schedule', { token }),
  createBlock: (block, done, token) => apiRequest('/schedule', { method: 'POST', body: toBackendBlock(block, done), token }),
  updateBlock: (id, patch, token) => apiRequest(`/schedule/${id}`, { method: 'PUT', body: patch, token }),
  deleteBlock: (id, token) => apiRequest(`/schedule/${id}`, { method: 'DELETE', token }),

  createSession: (payload, token) => apiRequest('/sessions', { method: 'POST', body: payload, token }),
}
