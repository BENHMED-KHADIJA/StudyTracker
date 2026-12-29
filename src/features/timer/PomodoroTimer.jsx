import { useState } from 'react'
import { createPortal } from 'react-dom'
import { usePomodoroTimer } from '../../hooks/usePomodoroTimer.js'
import { useFloatingTimer } from '../../hooks/useFloatingTimer.js'
import './timer.css'

const pad = (n) => String(n).padStart(2, '0')

// Minimal SVG icons — no emojis
const Icon = {
  play: (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
      <polygon points="2,1 13,7 2,13" />
    </svg>
  ),
  pause: (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
      <rect x="2" y="1" width="4" height="12" rx="1" />
      <rect x="8" y="1" width="4" height="12" rx="1" />
    </svg>
  ),
  skip: (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
      <polygon points="1,2 9,7 1,12" />
      <rect x="10" y="2" width="3" height="10" rx="1" />
    </svg>
  ),
  reset: (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M12 7A5 5 0 1 1 9 2.5" />
      <polyline points="9,1 9,4 12,4" />
    </svg>
  ),
  close: (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <line x1="1" y1="1" x2="11" y2="11" />
      <line x1="11" y1="1" x2="1" y2="11" />
    </svg>
  ),
  gear: (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <line x1="1.5" y1="4" x2="12.5" y2="4" />
      <line x1="1.5" y1="10" x2="12.5" y2="10" />
      <circle cx="9" cy="4" r="1.7" fill="var(--panel)" />
      <circle cx="5" cy="10" r="1.7" fill="var(--panel)" />
    </svg>
  ),
  float: (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1.5" y="2" width="11" height="9" rx="1.5" />
      <rect x="6.5" y="6" width="5" height="3.5" rx="0.8" fill="currentColor" stroke="none" />
    </svg>
  ),
  timer: (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="7" cy="8" r="5" />
      <line x1="7" y1="8" x2="7" y2="5" />
      <line x1="5" y1="1" x2="9" y2="1" />
    </svg>
  ),
}

const MODE_LABELS = {
  'work': 'Focus',
  'short-break': 'Short Break',
  'long-break': 'Long Break',
}

const CIRCUMFERENCE = 2 * Math.PI * 54

export default function PomodoroTimer({ courses = [], onSessionComplete }) {
  const [open, setOpen] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const timer = usePomodoroTimer({ onSessionComplete })

  const mins = Math.floor(timer.secondsLeft / 60)
  const secs = timer.secondsLeft % 60
  const isWork = timer.mode === 'work'
  const accentColor = isWork ? 'var(--moss)' : 'var(--sun)'

  // Floating (always-on-top) window — stays visible when the browser is minimised
  const floating = useFloatingTimer({
    label: MODE_LABELS[timer.mode],
    timeText: `${pad(mins)}:${pad(secs)}`,
    progress: timer.progress,
    isRunning: timer.isRunning,
    accent: isWork ? '#c98a4b' : '#a6a86c',
    onPlay: timer.start,
    onPause: timer.pause,
  })

  const card = (
    <TimerCard
      timer={timer}
      courses={courses}
      accentColor={accentColor}
      showSettings={showSettings}
      onToggleSettings={() => setShowSettings((v) => !v)}
      floating={floating}
      isFloating={floating.kind === 'document' && !!floating.pipWindow}
      onMinimise={() => setOpen(false)}
    />
  )

  // The card lives inside the floating window while it is open
  if (floating.kind === 'document' && floating.pipWindow) {
    return (
      <>
        {createPortal(<div className="pip-root">{card}</div>, floating.pipWindow.document.body)}
        <button
          className={`pomodoro-pill ${timer.isRunning ? 'pulsing' : ''}`}
          onClick={floating.close}
          title="Timer is floating — click to bring it back"
          style={{ '--accent': accentColor }}
        >
          <span className="pill-icon">{Icon.float}</span>
          <span className="pill-time">{pad(mins)}:{pad(secs)}</span>
          {timer.isRunning && <span className="pill-dot" />}
        </button>
      </>
    )
  }

  /* ── Pill ── */
  if (!open) {
    return (
      <button
        className={`pomodoro-pill ${timer.isRunning ? 'pulsing' : ''}`}
        onClick={() => setOpen(true)}
        title="Open Focus Timer"
        style={{ '--accent': accentColor }}
      >
        <span className="pill-icon">{Icon.timer}</span>
        <span className="pill-time">{pad(mins)}:{pad(secs)}</span>
        {timer.isRunning && <span className="pill-dot" />}
      </button>
    )
  }

  return card
}

/** The timer card itself — rendered in the page or inside the floating window. */
function TimerCard({ timer, courses, accentColor, showSettings, onToggleSettings, floating, isFloating, onMinimise }) {
  const mins = Math.floor(timer.secondsLeft / 60)
  const secs = timer.secondsLeft % 60
  const strokeDashoffset = CIRCUMFERENCE * (1 - timer.progress)
  const cyclePosition = timer.roundDone

  // Floating window: just the countdown and the three buttons — nothing else.
  if (isFloating) {
    return (
      <div className="pomodoro-float" style={{ '--accent': accentColor }}>
        <div className="pomodoro-ring-wrap">
          <svg width="130" height="130" viewBox="0 0 130 130">
            <circle cx="65" cy="65" r="54" fill="none" stroke="var(--line)" strokeWidth="7" />
            <circle
              cx="65" cy="65" r="54"
              fill="none"
              stroke={accentColor}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 65 65)"
              style={{ transition: 'stroke-dashoffset 0.9s linear' }}
            />
          </svg>
          <div className="pomodoro-time">{pad(mins)}:{pad(secs)}</div>
        </div>
        <div className="pomodoro-controls">
          {timer.isRunning ? (
            <button className="pomo-btn" onClick={timer.pause} title="Pause">{Icon.pause}<span>Pause</span></button>
          ) : (
            <button className="pomo-btn primary" onClick={timer.start} title="Start">{Icon.play}<span>Start</span></button>
          )}
          <button className="pomo-btn" onClick={timer.skip} title="Skip phase">{Icon.skip}<span>Skip</span></button>
          <button className="pomo-btn" onClick={timer.reset} title="Reset">{Icon.reset}<span>Reset</span></button>
        </div>
      </div>
    )
  }

  return (
    <div className={`pomodoro-card ${isFloating ? 'is-floating' : ''}`} style={{ '--accent': accentColor }}>

      {/* Header */}
      <div className="pomodoro-header">
        <span className="pomodoro-mode-label">{MODE_LABELS[timer.mode]}</span>
        <div className="pomodoro-header-actions">
          <button
            className={`pomodoro-close ${showSettings ? 'is-on' : ''}`}
            onClick={onToggleSettings}
            aria-label="Customise timer and rounds"
            aria-pressed={showSettings}
            title="Customise rounds"
          >
            {Icon.gear}
          </button>
          {floating.supported && (
            <button
              className={`pomodoro-close ${floating.active ? 'is-on' : ''}`}
              onClick={floating.active ? floating.close : floating.open}
              aria-label={floating.active ? 'Bring the timer back to the page' : 'Float the timer in its own window'}
              title={floating.active ? 'Bring back to the page' : 'Float on top of other windows'}
            >
              {Icon.float}
            </button>
          )}
          {!isFloating && (
            <button className="pomodoro-close" onClick={onMinimise} aria-label="Minimise timer">
              {Icon.close}
            </button>
          )}
        </div>
      </div>

      {/* Session dots — one per focus session in the round */}
      <div className="pomodoro-dots">
        {Array.from({ length: timer.roundLength }, (_, i) => (
          <span key={i} className={`pomodoro-dot ${i < cyclePosition ? 'filled' : ''}`} title={`Session ${i + 1} of ${timer.roundLength}`} />
        ))}
        <span className="pomodoro-cycle-label">Round {timer.roundNumber}</span>
      </div>

      {/* Ring */}
      <div className="pomodoro-ring-wrap">
        <svg width="130" height="130" viewBox="0 0 130 130">
          <circle cx="65" cy="65" r="54" fill="none" stroke="var(--line)" strokeWidth="7" />
          <circle
            cx="65" cy="65" r="54"
            fill="none"
            stroke={accentColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            transform="rotate(-90 65 65)"
            style={{ transition: 'stroke-dashoffset 0.9s linear' }}
          />
        </svg>
        <div className="pomodoro-time">{pad(mins)}:{pad(secs)}</div>
      </div>

      {/* Controls */}
      <div className="pomodoro-controls">
        {timer.isRunning ? (
          <button className="pomo-btn" onClick={timer.pause} title="Pause">{Icon.pause}<span>Pause</span></button>
        ) : (
          <button className="pomo-btn primary" onClick={timer.start} title="Start">{Icon.play}<span>Start</span></button>
        )}
        <button className="pomo-btn" onClick={timer.skip} title="Skip phase">{Icon.skip}<span>Skip</span></button>
        <button className="pomo-btn" onClick={timer.reset} title="Reset">{Icon.reset}<span>Reset</span></button>
      </div>

      {/* Course */}
      {courses.length > 0 && (
        <label className="pomo-label">
          Course
          <select
            value={timer.linkedCourseId}
            onChange={(e) => timer.setLinkedCourse(e.target.value)}
            className="pomo-select"
          >
            <option value="">—</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
      )}

      {/* Settings — rounds and durations are all customisable */}
      {showSettings && (
        <div className="pomodoro-settings">
          {[
            { key: 'work', label: 'Focus', value: timer.workMins, unit: 'm' },
            { key: 'shortBreak', label: 'Short break', value: timer.shortBreakMins, unit: 'm' },
            { key: 'longBreak', label: 'Long break', value: timer.longBreakMins, unit: 'm' },
            { key: 'roundLength', label: 'Sessions / round', value: timer.roundLength, unit: '' },
          ].map((row) => (
            <div className="pomo-setting-row" key={row.key}>
              <span className="pomo-setting-label">{row.label}</span>
              <div className="pomo-setting-ctrl">
                <button
                  className="pomo-stepper"
                  type="button"
                  aria-label={`Decrease ${row.label}`}
                  onClick={() => timer.stepSetting(row.key, -1)}
                >−</button>
                <span className="pomo-setting-val">{row.value}{row.unit}</span>
                <button
                  className="pomo-stepper"
                  type="button"
                  aria-label={`Increase ${row.label}`}
                  onClick={() => timer.stepSetting(row.key, 1)}
                >+</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="pomo-setting-row pomo-footer-row">
        <span className="pomo-setting-val" style={{ color: 'var(--accent)' }}>
          {timer.sessionCount} {timer.sessionCount === 1 ? 'session' : 'sessions'} done
        </span>
        <button
          className="pomo-link-btn"
          type="button"
          onClick={timer.resetRounds}
          title="Go back to round 1 (your session total is kept)"
        >
          Restart rounds
        </button>
      </div>

    </div>
  )
}
