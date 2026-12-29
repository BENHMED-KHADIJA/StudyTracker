import { useState } from 'react'

/* ── Flame SVG icon for streak ─────────────────── */
const FlameIcon = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M8 1C6.5 3.5 5 5 5 7.5a3 3 0 006 0C11 7 10 5.5 9.5 4c-.3 1-.8 1.5-1.5 2C8 4.5 8.5 3 8 1z"/>
    <path d="M8 10a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" opacity=".6"/>
  </svg>
)

/* ── Cloud backup icon ──────────────────────────── */
const CloudIcon = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M4.5 11a3 3 0 010-6 3.5 3.5 0 016.9 1A2.5 2.5 0 0113 11H4.5z"/>
    <line x1="8" y1="8" x2="8" y2="13"/>
    <polyline points="6,11 8,13 10,11"/>
  </svg>
)

/* ── Restore icon ───────────────────────────────── */
const RestoreIcon = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M3 8a5 5 0 105-5H5"/>
    <polyline points="3,5 3,8 6,8"/>
  </svg>
)

export default function Topbar({
  today,
  theme,
  onToggleTheme,
  user,
  onAuthClick,
  streak,
  onBackup,
  onRestore,
  backupMessage,
}) {
  const [showBackup, setShowBackup] = useState(false)

  const avatarInitials = user?.displayName
    ? user.displayName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'AY'

  return (
    <header className="topbar">
      {/* Left: date */}
      <span className="topbar-date">{today}</span>

      {/* Right: streak + backup + theme + auth */}
      <div className="top-actions">

        {/* Day streak pill */}
        {streak > 0 && (
          <div
            className={`streak-pill ${streak >= 7 ? 'streak-hot' : ''}`}
            title={`${streak}-day study streak`}
            aria-label={`${streak} day streak`}
          >
            <FlameIcon />
            <span className="streak-num">{streak}</span>
            <span className="streak-label">day streak</span>
          </div>
        )}

        {/* Backup / restore dropdown */}
        <div className="backup-dropdown-wrap" style={{ position: 'relative' }}>
          <button
            className="topbar-icon-btn"
            onClick={() => setShowBackup(!showBackup)}
            title="Backup & restore"
            aria-expanded={showBackup}
            aria-label="Open backup options"
          >
            <CloudIcon />
          </button>
          {showBackup && (
            <div className="backup-popover" role="dialog" aria-label="Backup options">
              <p className="backup-pop-title">Cloud backup</p>
              {backupMessage && (
                <p className="backup-pop-msg">{backupMessage}</p>
              )}
              <div className="backup-pop-actions">
                <button
                  className="topbar-action-btn"
                  onClick={() => { onBackup?.(); setShowBackup(false) }}
                >
                  <CloudIcon /> Back up now
                </button>
                <button
                  className="topbar-action-btn"
                  onClick={() => { onRestore?.(); setShowBackup(false) }}
                >
                  <RestoreIcon /> Restore
                </button>
              </div>
              {!user && (
                <p className="backup-pop-hint">Sign in with Google to enable cloud backup.</p>
              )}
              <button
                className="backup-pop-close"
                onClick={() => setShowBackup(false)}
                aria-label="Close backup panel"
              >×</button>
            </div>
          )}
        </div>

        {/* Theme toggle */}
        <button
          className="topbar-icon-btn theme-toggle"
          onClick={onToggleTheme}
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {theme === 'light' ? (
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <circle cx="8" cy="8" r="3"/>
              <line x1="8" y1="1" x2="8" y2="2.5"/>
              <line x1="8" y1="13.5" x2="8" y2="15"/>
              <line x1="1" y1="8" x2="2.5" y2="8"/>
              <line x1="13.5" y1="8" x2="15" y2="8"/>
              <line x1="3" y1="3" x2="4" y2="4"/>
              <line x1="12" y1="12" x2="13" y2="13"/>
              <line x1="12" y1="3" x2="13" y2="4"/>
              <line x1="3" y1="12" x2="4" y2="13"/>
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M13 9A5 5 0 017 3c0-.3 0-.6.05-.9A6 6 0 1013.9 9C13.6 9 13.3 9 13 9z"/>
            </svg>
          )}
        </button>

        {/* Auth button */}
        <button
          className="topbar-icon-btn auth-button"
          onClick={onAuthClick}
          title={user ? `Signed in as ${user.displayName || user.email}` : 'Sign in with Google'}
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Profile'}
              className="avatar-sm"
            />
          ) : (
            <div className="avatar-sm avatar-initials" title={user?.displayName || 'Sign in'}>
              {user ? avatarInitials : (
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <circle cx="8" cy="6" r="3"/>
                  <path d="M2 14c0-3 2.7-5 6-5s6 2 6 5"/>
                </svg>
              )}
            </div>
          )}
        </button>

      </div>
    </header>
  )
}
