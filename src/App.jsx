import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

// Layout & Modals
import Header from './components/layout/Header.jsx'
import AuthModal from './components/layout/AuthModal.jsx'
import MobileNav from './components/layout/MobileNav.jsx'
import QuoteFooter from './components/layout/QuoteFooter.jsx'
import BlockModal from './features/schedule/components/BlockModal.jsx'

// Feature Pages
import Overview from './features/overview/Overview.jsx'
import MySchedule from './features/schedule/MySchedule.jsx'
import Courses from './features/courses/Courses.jsx'
import Insights from './features/insights/Insights.jsx'
import AiCoach from './features/coach/AiCoach.jsx'
import Tasks from './features/tasks/Tasks.jsx'

// Floating Pomodoro Timer
import PomodoroTimer from './features/timer/PomodoroTimer.jsx'

// Feature Hooks
import { usePersistentState } from './hooks/usePersistentState.js'
import { calculateStreak } from './utils/streakUtils.js'
import { useBackendAuth } from './hooks/useBackendAuth.js'
import { useCourses } from './hooks/useCourses.js'
import { useSessions } from './hooks/useSessions.js'
import { useAuthBackup } from './hooks/useAuthBackup.js'
import { useTasks } from './hooks/useTasks.js'
import { OverviewWidgetsProvider } from './hooks/useOverviewWidgets.jsx'
import { COLOR_TO_TYPE } from './utils/courseColors.js'
import { api, toFrontendBlock, toFrontendCourse, toFrontendTask } from './lib/api.js'
import FxBackground from './fx/FxBackground.jsx'
import { usePointerFx } from './fx/usePointerFx.js'

export default function App() {
  // ==========================================
  // 1. APP-LEVEL STATE
  // ==========================================
  const [activePage, setActivePage] = useState('Overview')
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  const [dailyGoalMinutes, setDailyGoalMinutes] = usePersistentState('rhythm-daily-goal', 60)

  // Respect OS reduced-motion preference for subtle UI animations
  const fxOn = !reducedMotion
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return undefined
    const onChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  // Layout effect: set before children paint so count-up numbers animate on first load
  useLayoutEffect(() => {
    document.documentElement.dataset.fx = fxOn ? 'on' : 'off'
  }, [fxOn])
  usePointerFx(fxOn)

  // Start every page at the top when switching tabs
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [activePage])

  // ==========================================
  // 2. FEATURE HOOKS
  // ==========================================
  const backendAuth = useBackendAuth()
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [syncState, setSyncState] = useState({ message: '', error: false })
  const syncedTokenRef = useRef(null)

  const authToken = backendAuth.isAuthenticated ? backendAuth.token : null
  const coursesHook = useCourses(authToken)
  const sessionsHook = useSessions(coursesHook.courses, authToken)
  const tasksHook = useTasks(authToken)
  const backupHook = useAuthBackup({
    sessions: sessionsHook.sessions,
    courses: coursesHook.courses,
    completed: sessionsHook.completed,
    tasks: tasksHook.tasks,
  })

  // Handle clickable verification link (?verifyToken=...) from confirmation emails
  const verifyHandledRef = useRef(false)
  useEffect(() => {
    if (verifyHandledRef.current) return
    const params = new URLSearchParams(window.location.search)
    const verifyToken = params.get('verifyToken')
    if (!verifyToken) return
    verifyHandledRef.current = true
    params.delete('verifyToken')
    const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`
    window.history.replaceState({}, '', cleanUrl)

    backendAuth.verifyEmail({ token: verifyToken })
      .then(() => {
        setSyncState({ message: 'Email confirmed! You are now signed in.', error: false })
      })
      .catch((err) => {
        setSyncState({ message: err.message || 'Email verification link is invalid or expired.', error: true })
      })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Refs holding latest local data for one-time migration on registration
  const localDataRef = useRef({})
  localDataRef.current = {
    courses: coursesHook.courses,
    sessions: sessionsHook.sessions,
    completed: sessionsHook.completed,
    tasks: tasksHook.tasks,
  }

  // Pull account data from MongoDB on login/restore; seed local data on brand-new register
  useEffect(() => {
    if (!authToken) {
      syncedTokenRef.current = null
      setSyncState({ message: '', error: false })
      return undefined
    }
    if (syncedTokenRef.current === authToken) return undefined
    syncedTokenRef.current = authToken
    let cancelled = false

    const syncInitial = async () => {
      try {
        setSyncState({ message: 'Syncing with backend…', error: false })

        if (backendAuth.justRegistered) {
          const { courses, sessions, completed, tasks } = localDataRef.current
          const idMap = new Map()
          const uploadedCourses = []
          for (const course of courses) {
            const doc = await api.createCourse(course, authToken)
            const mapped = toFrontendCourse(doc)
            idMap.set(String(course.id), mapped.id)
            uploadedCourses.push(mapped)
          }

          const uploadedBlocks = []
          for (const block of sessions) {
            const nextCourseId = idMap.get(String(block.courseId)) || ''
            const doc = await api.createBlock(
              { ...block, courseId: nextCourseId },
              completed.includes(block.id),
              authToken
            )
            uploadedBlocks.push(toFrontendBlock(doc))
          }

          const uploadedTasks = []
          for (const task of tasks) {
            const nextCourseId = idMap.get(String(task.courseId)) || ''
            const doc = await api.createTask({ ...task, courseId: nextCourseId }, authToken)
            uploadedTasks.push(toFrontendTask(doc))
          }

          if (!cancelled) {
            coursesHook.replaceCourses(uploadedCourses)
            sessionsHook.replaceSessions(
              uploadedBlocks,
              uploadedBlocks.filter((b) => b.done).map((b) => b.id)
            )
            tasksHook.replaceTasks(uploadedTasks)
            backendAuth.clearJustRegistered()
            setSyncState({ message: 'Synced with backend', error: false })
          }
          return
        }

        const [rawCourses, rawBlocks, rawTasks] = await Promise.all([
          api.getCourses(authToken),
          api.getBlocks(authToken),
          api.getTasks(authToken),
        ])
        if (cancelled) return
        const nextCourses = rawCourses.map(toFrontendCourse)
        const nextBlocks = rawBlocks.map(toFrontendBlock)
        const nextTasks = rawTasks.map(toFrontendTask)
        coursesHook.replaceCourses(nextCourses)
        sessionsHook.replaceSessions(
          nextBlocks,
          nextBlocks.filter((b) => b.done).map((b) => b.id)
        )
        tasksHook.replaceTasks(nextTasks)
        setSyncState((prev) => ({
          message: prev.message.startsWith('Email confirmed')
            ? prev.message
            : 'Synced with backend',
          error: false,
        }))
      } catch (err) {
        console.error('Initial backend sync failed:', err)
        if (!cancelled) {
          setSyncState({ message: `Sync error: ${err.message}`, error: true })
        }
      }
    }

    syncInitial()
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken, backendAuth.justRegistered])

  // Day streak shown as a minimal pill in the header
  const streak = calculateStreak(sessionsHook.sessions, sessionsHook.completed)

  // Format today's date for the Overview hero
  const today = useMemo(
    () =>
      new Intl.DateTimeFormat('en', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }).format(new Date()),
    []
  )

  // ==========================================
  // 3. EVENT HANDLERS
  // ==========================================
  const handleAuthAction = () => {
    if (backupHook.auth.user) {
      backupHook.signOut()
    } else {
      backupHook.authenticate()
    }
  }

  const handleModalSubmit = (event) => {
    event.preventDefault()
    sessionsHook.saveBlock(sessionsHook.modal)
    sessionsHook.closeModal()
  }

  // When Pomodoro completes a work session, log it as a completed block (optional auto-add)
  const handlePomodoroComplete = (courseId, minutes) => {
    // Auto-add a completed session block
    const today = new Date()
    const dateKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    const timeStr = `${String(today.getHours()).padStart(2, '0')}:${String(today.getMinutes()).padStart(2, '0')}`

    const linkedCourse = coursesHook.courses.find((c) => String(c.id) === String(courseId))
    const newBlock = {
      title: linkedCourse ? linkedCourse.name : 'Pomodoro session',
      date: dateKey,
      time: timeStr,
      length: minutes,
      courseId: courseId || '',
      kind: 'study',
      type: linkedCourse ? (COLOR_TO_TYPE[linkedCourse.color] || 'focus') : 'focus',
      notes: 'Logged automatically by Pomodoro timer',
    }
    sessionsHook.saveBlock(newBlock, true)
    sessionsHook.logCompletedSession({
      courseId,
      duration: minutes,
      type: 'pomodoro',
      notes: 'Logged automatically by Pomodoro timer',
    })
  }

  // ==========================================
  // 4. ACTIVE PAGE RESOLVER
  // ==========================================
  const renderActivePage = () => {
    switch (activePage) {
      case 'Overview':
        return (
          <Overview
            sessions={sessionsHook.sessions}
            courses={coursesHook.courses}
            completed={sessionsHook.completed}
            focusMinutes={sessionsHook.focusMinutes}
            completion={sessionsHook.completion}
            weekDates={sessionsHook.weekDates}
            weekOffset={sessionsHook.weekOffset}
            setWeekOffset={sessionsHook.setWeekOffset}
            onToggle={sessionsHook.toggleComplete}
            onRemove={sessionsHook.removeBlock}
            onEdit={sessionsHook.setModal}
            onMove={sessionsHook.moveBlock}
            onAdd={sessionsHook.openNewBlock}
            onNavigate={setActivePage}
            today={today}
            upcomingTasks={tasksHook.upcomingTasks}
            overdueTasks={tasksHook.overdueTasks}
            dailyGoalMinutes={dailyGoalMinutes}
            setDailyGoalMinutes={setDailyGoalMinutes}
            tasks={tasksHook.tasks}
          />
        )

      case 'My schedule':
        return (
          <MySchedule
            sessions={sessionsHook.sessions}
            completed={sessionsHook.completed}
            onToggle={sessionsHook.toggleComplete}
            onRemove={sessionsHook.removeBlock}
            onRemoveMany={sessionsHook.removeBlocks}
            onEdit={sessionsHook.setModal}
            onAdd={sessionsHook.openNewBlock}
          />
        )

      case 'Courses':
        return (
          <Courses
            courses={coursesHook.courses}
            sessions={sessionsHook.sessions}
            completed={sessionsHook.completed}
            onAdd={coursesHook.addCourse}
            onUpdate={coursesHook.updateCourse}
            onRemove={coursesHook.removeCourse}
            onRemoveMany={coursesHook.removeCourses}
            onAddChapter={coursesHook.addChapter}
            onUpdateChapter={coursesHook.updateChapter}
            onRemoveChapter={coursesHook.removeChapter}
            onAddTitle={coursesHook.addTitle}
            onUpdateTitle={coursesHook.updateTitle}
            onRemoveTitle={coursesHook.removeTitle}
            onRemoveItems={coursesHook.removeChapterItems}
          />
        )

      case 'Tasks':
        return (
          <Tasks
            tasks={tasksHook.tasks}
            courses={coursesHook.courses}
            overdueTasks={tasksHook.overdueTasks}
            upcomingTasks={tasksHook.upcomingTasks}
            onAdd={tasksHook.addTask}
            onToggle={tasksHook.toggleTask}
            onUpdate={tasksHook.updateTask}
            onRemove={tasksHook.removeTask}
          />
        )

      case 'Insights':
        return (
          <Insights
            sessions={sessionsHook.sessions}
            completed={sessionsHook.completed}
            courses={coursesHook.courses}
            tasks={tasksHook.tasks}
            dailyGoalMinutes={dailyGoalMinutes}
            backupMode={backupHook.backupMode}
            setBackupMode={backupHook.setBackupMode}
            onBackup={backupHook.runBackup}
            message={backupHook.auth.message}
            configured={backupHook.isFirebaseConfigured}
          />
        )

      case 'AI coach':
        return (
          <AiCoach
            sessions={sessionsHook.sessions}
            completed={sessionsHook.completed}
            courses={coursesHook.courses}
            tasks={tasksHook.tasks}
            dailyGoalMinutes={dailyGoalMinutes}
            onSuggestBlock={sessionsHook.setModal}
          />
        )

      default:
        return null
    }
  }

  // ==========================================
  // 5. APPLICATION LAYOUT
  // ==========================================
  return (
    <OverviewWidgetsProvider>
    <div className="app-shell">
      {fxOn && <FxBackground />}
      <Header
        activePage={activePage}
        setActivePage={setActivePage}
        accountUser={backendAuth.user}
        syncMessage={syncState.message}
        syncError={syncState.error}
        onOpenAuth={() => setShowAuthModal(true)}
        onSignOutAccount={() => backendAuth.logout()}
        user={backupHook.auth.user}
        onAuthClick={handleAuthAction}
        streak={streak.currentStreak}
        onBackup={backupHook.runBackup}
        onRestore={backupHook.runRestore}
        backupMessage={backupHook.auth.message}
      />

      <main className="page">
        {syncState.message && (syncState.error || syncState.message.startsWith('Email confirmed')) && (
          <p className={`sync-banner ${syncState.error ? 'is-error' : ''}`} role={syncState.error ? 'alert' : 'status'}>
            {syncState.message}
          </p>
        )}
        <div key={activePage} className="page-fx">
          {renderActivePage()}
        </div>
        <QuoteFooter />
      </main>

      {/* Backend sign in / create account modal */}
      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onLogin={backendAuth.login}
          onRegister={backendAuth.register}
          onVerifyEmail={backendAuth.verifyEmail}
          onResendVerification={backendAuth.resendVerification}
        />
      )}

      {/* Block editor modal */}
      {sessionsHook.modal && (
        <BlockModal
          block={sessionsHook.modal}
          courses={coursesHook.courses}
          setBlock={sessionsHook.setModal}
          onClose={sessionsHook.closeModal}
          onSubmit={handleModalSubmit}
        />
      )}

      {/* Floating Pomodoro Timer (always visible) */}
      <PomodoroTimer
        courses={coursesHook.courses}
        onSessionComplete={handlePomodoroComplete}
      />

      {/* Mobile bottom navigation */}
      <MobileNav activePage={activePage} setActivePage={setActivePage} />
    </div>
    </OverviewWidgetsProvider>
  )
}
