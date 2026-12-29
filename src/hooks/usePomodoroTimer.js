import { useState, useEffect, useRef, useCallback } from 'react'
import { usePersistentState } from './usePersistentState.js'

export const POMODORO_DEFAULTS = {
  work: 25,
  shortBreak: 5,
  longBreak: 15,
  roundLength: 4, // focus sessions in one round (a long break follows the last one)
}

// Allowed range + step for every customisable value.
export const POMODORO_LIMITS = {
  work: { min: 1, max: 90, step: 5 },
  shortBreak: { min: 1, max: 30, step: 1 },
  longBreak: { min: 5, max: 60, step: 5 },
  roundLength: { min: 2, max: 8, step: 1 },
}

const clamp = (key, value) => {
  const { min, max } = POMODORO_LIMITS[key]
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : POMODORO_DEFAULTS[key]
}

const PHASE_LABEL = { work: 'Focus', 'short-break': 'Short break', 'long-break': 'Long break' }
const baseTitle = typeof document !== 'undefined' ? document.title : ''

/**
 * Ticks even when the tab is hidden or the browser is minimised.
 * Browsers slow down setInterval in background tabs (down to once a minute),
 * but a Web Worker is not throttled — so it drives the clock. The clock itself
 * is computed from timestamps, so a late tick never makes the timer drift.
 */
function useTicker(active, onTick) {
  const tickRef = useRef(onTick)
  tickRef.current = onTick

  useEffect(() => {
    if (!active) return undefined
    let worker
    let fallback
    try {
      const src = 'let t;onmessage=(e)=>{clearInterval(t);if(e.data==="start")t=setInterval(()=>postMessage(0),250)}'
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))
      worker = new Worker(url)
      URL.revokeObjectURL(url)
      worker.onmessage = () => tickRef.current()
      worker.postMessage('start')
    } catch (_) {
      fallback = setInterval(() => tickRef.current(), 500)
    }
    const wake = () => tickRef.current()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    return () => {
      worker?.terminate()
      clearInterval(fallback)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
    }
  }, [active])
}

/**
 * Pomodoro focus timer hook.
 *
 * - A "round" is `roundLength` focus sessions followed by a long break.
 * - The running timer is stored as an end timestamp (and saved), so it keeps
 *   counting while the person is on another page, in another tab, with the
 *   browser minimised, or even after a reload.
 */
export function usePomodoroTimer({ onSessionComplete } = {}) {
  // Total finished focus sessions (all time) — kept under its original key.
  const [sessionCount, setSessionCount] = usePersistentState('rhythm-pomodoro-sessions', 0)
  const [settings, setSettings] = usePersistentState('rhythm-pomodoro-settings', POMODORO_DEFAULTS)
  const [round, setRound] = usePersistentState('rhythm-pomodoro-round', {
    number: Math.floor(sessionCount / POMODORO_DEFAULTS.roundLength) + 1,
    done: sessionCount % POMODORO_DEFAULTS.roundLength,
  })
  const cfg = { ...POMODORO_DEFAULTS, ...settings }

  // run = what the clock is doing. endAt is set only while running.
  const [run, setRun] = usePersistentState('rhythm-pomodoro-run', {
    mode: 'work',
    endAt: null,
    remaining: cfg.work * 60,
    courseId: '',
  })
  const [now, setNow] = useState(() => Date.now())

  const { mode, endAt, courseId: linkedCourseId } = run
  const isRunning = endAt != null
  const secondsLeft = isRunning ? Math.max(0, Math.ceil((endAt - now) / 1000)) : run.remaining

  const durationFor = (m, c = cfg) => {
    if (m === 'work') return c.work * 60
    if (m === 'long-break') return c.longBreak * 60
    return c.shortBreak * 60
  }

  // Soft beep using AudioContext (best effort — a hidden tab may block it)
  const playBeep = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.setValueAtTime(660, ctx.currentTime)
      gain.gain.setValueAtTime(0.25, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.6)
    } catch (_) {
      // AudioContext not available — silent
    }
  }

  // System notification, so a finished phase is noticed while the window is hidden
  const notify = (finishedMode, nextMode) => {
    try {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
      new Notification(`${PHASE_LABEL[finishedMode]} finished`, {
        body: nextMode === 'work' ? 'Ready for your next focus session.' : `Time for a ${PHASE_LABEL[nextMode].toLowerCase()}.`,
        tag: 'rhythm-pomodoro',
      })
    } catch (_) {
      // Notifications unavailable — ignore
    }
  }

  // Finish the current phase and move to the next one.
  // `log` is true when a focus session was actually completed (not skipped).
  const advance = ({ log, announce }) => {
    if (mode !== 'work') {
      setRun((prev) => ({ ...prev, mode: 'work', endAt: null, remaining: cfg.work * 60 }))
      if (announce) notify(mode, 'work')
      return
    }

    const doneInRound = round.done + 1
    const roundFinished = doneInRound >= cfg.roundLength
    const nextMode = roundFinished ? 'long-break' : 'short-break'

    setSessionCount((c) => c + 1)
    setRound((prev) =>
      prev.done + 1 >= cfg.roundLength
        ? { number: prev.number + 1, done: 0 }
        : { ...prev, done: prev.done + 1 }
    )
    setRun((prev) => ({ ...prev, mode: nextMode, endAt: null, remaining: durationFor(nextMode) }))
    if (announce) notify(mode, nextMode)
    if (log && onSessionComplete) onSessionComplete(linkedCourseId, cfg.work)
  }

  // Clock tick: refresh "now"; finish the phase the moment the end time passes.
  const firedFor = useRef(null)
  const tick = useCallback(() => setNow(Date.now()), [])
  useTicker(isRunning, tick)

  useEffect(() => {
    if (!isRunning || now < endAt || firedFor.current === endAt) return
    firedFor.current = endAt
    // If the app was closed past the end time there is nothing to hear — stay quiet.
    const late = now - endAt > 3000
    if (!late) playBeep()
    advance({ log: true, announce: !late })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, endAt, isRunning])

  // Show the countdown in the browser tab title while running
  useEffect(() => {
    if (!isRunning) {
      document.title = baseTitle
      return undefined
    }
    const m = Math.floor(secondsLeft / 60)
    const s = secondsLeft % 60
    document.title = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} · ${PHASE_LABEL[mode]}`
    return () => { document.title = baseTitle }
  }, [isRunning, secondsLeft, mode])

  const start = () => {
    // Ask once (this click is the user gesture) so a finished phase can notify.
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission()
    } catch (_) { /* ignore */ }
    const t = Date.now()
    setNow(t)
    setRun((prev) => {
      const remaining = prev.endAt != null ? Math.max(0, Math.ceil((prev.endAt - t) / 1000)) : prev.remaining
      const safeRemaining = remaining > 0 ? remaining : durationFor(prev.mode)
      return { ...prev, endAt: t + safeRemaining * 1000, remaining: safeRemaining }
    })
  }

  const pause = () => {
    const t = Date.now()
    setRun((prev) => ({
      ...prev,
      endAt: null,
      remaining: prev.endAt != null ? Math.max(0, Math.ceil((prev.endAt - t) / 1000)) : prev.remaining,
    }))
  }

  const reset = () => setRun((prev) => ({ ...prev, endAt: null, remaining: durationFor(prev.mode) }))

  const skip = () => advance({ log: false, announce: false })

  const setLinkedCourse = (id) => setRun((prev) => ({ ...prev, courseId: id }))

  // Change one setting. An idle timer showing that phase updates immediately.
  const updateSetting = (key, value) => {
    const next = clamp(key, value)
    const merged = { ...cfg, [key]: next }
    setSettings(merged)

    if (key === 'roundLength' && round.done >= next) {
      setRound((prev) => ({ number: prev.number + 1, done: 0 }))
    }
    const phaseKey = { work: 'work', shortBreak: 'short-break', longBreak: 'long-break' }[key]
    if (phaseKey === mode && !isRunning) setRun((prev) => ({ ...prev, remaining: durationFor(prev.mode, merged) }))
  }

  const stepSetting = (key, direction) => {
    const { step } = POMODORO_LIMITS[key]
    updateSetting(key, cfg[key] + direction * step)
  }

  // Back to round 1 (session total is kept).
  const resetRounds = () => {
    setRound({ number: 1, done: 0 })
    setRun((prev) => ({ ...prev, mode: 'work', endAt: null, remaining: cfg.work * 60 }))
  }

  const totalSeconds = durationFor(mode)
  const progress = totalSeconds > 0 ? Math.min(1, Math.max(0, (totalSeconds - secondsLeft) / totalSeconds)) : 0

  return {
    mode,
    secondsLeft,
    isRunning,
    sessionCount,
    workMins: cfg.work,
    shortBreakMins: cfg.shortBreak,
    longBreakMins: cfg.longBreak,
    roundLength: cfg.roundLength,
    roundNumber: round.number,
    roundDone: round.done,
    linkedCourseId,
    progress,
    start,
    pause,
    reset,
    skip,
    stepSetting,
    resetRounds,
    setLinkedCourse,
  }
}
