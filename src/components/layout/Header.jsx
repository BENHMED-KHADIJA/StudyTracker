import { useEffect, useRef, useState } from 'react'
import { NAV_ITEMS } from './navConfig.jsx'

const FlameIcon = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M8 1C6.5 3.5 5 5 5 7.5a3 3 0 006 0C11 7 10 5.5 9.5 4c-.3 1-.8 1.5-1.5 2C8 4.5 8.5 3 8 1z" />
    <path d="M8 10a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" opacity=".6" />
  </svg>
)

const CloudIcon = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M4.5 11a3 3 0 010-6 3.5 3.5 0 016.9 1A2.5 2.5 0 0113 11H4.5z" />
    <line x1="8" y1="8" x2="8" y2="13" />
    <polyline points="6,11 8,13 10,11" />
  </svg>
)

const RestoreIcon = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M3 8a5 5 0 105-5H5" />
    <polyline points="3,5 3,8 6,8" />
  </svg>
)

const UserIcon = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <circle cx="8" cy="6" r="3" />
    <path d="M2 14c0-3 2.7-5 6-5s6 2 6 5" />
  </svg>
)

/**
 * Sticky application header: brand · primary nav · quick actions.
 * Replaces the old Sidebar + Topbar pair.
 */
export default function Header({
  activePage,
  setActivePage,
  accountUser,
  syncMessage,
  syncError,
  onOpenAuth,
  onSignOutAccount,
  user,
  onAuthClick,
  streak,
  onBackup,
  onRestore,
  backupMessage,
}) {
  const [showBackup, setShowBackup] = useState(false)
  const backupRef = useRef(null)
  const [showAccount, setShowAccount] = useState(false)
  const accountRef = useRef(null)

  // Sliding "pill" behind the active tab
  const navRef = useRef(null)
  const [pill, setPill] = useState(null)
  useEffect(() => {
    const nav = navRef.current
    if (!nav) return undefined
    const measure = () => {
      const el = nav.querySelector('.nav-link.active')
      if (el && el.offsetWidth > 0) setPill({ x: el.offsetLeft, w: el.offsetWidth })
      else setPill(null)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(nav)
    nav.querySelectorAll('.nav-link').forEach((n) => ro.observe(n))
    document.fonts?.ready?.then(measure)
    return () => ro.disconnect()
  }, [activePage])

  // Close the backup popover on outside click or Escape
  useEffect(() => {
    if (!showBackup) return undefined
    const onPointerDown = (e) => {
      if (backupRef.current && !backupRef.current.contains(e.target)) setShowBackup(false)
    }
    const onKeyDown = (e) => e.key === 'Escape' && setShowBackup(false)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [showBackup])

  // Close the account popover on outside click or Escape
  useEffect(() => {
    if (!showAccount) return undefined
    const onPointerDown = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) setShowAccount(false)
    }
    const onKeyDown = (e) => e.key === 'Escape' && setShowAccount(false)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [showAccount])

  const displayName = accountUser?.name || user?.displayName || ''
  const initials = displayName
    ? displayName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : ''

  return (
    <header className="app-header">
      <div className="app-header-inner">
        {/* Brand */}
        <button
          type="button"
          className="brand"
          onClick={() => setActivePage('Overview')}
          aria-label="rhythm — go to overview"
        >
          <span className="brand-mark">r</span>
          <span className="brand-name">rhythm</span>
        </button>

        {/* Primary navigation (desktop / tablet — mobile uses the bottom bar) */}
        <nav className={`main-nav ${pill ? 'has-pill' : ''}`} aria-label="Primary" ref={navRef}>
          <span className="nav-pill" aria-hidden="true" style={pill ? { width: pill.w, transform: `translateX(${pill.x}px)` } : undefined} />
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-link ${activePage === item.id ? 'active' : ''}`}
              aria-current={activePage === item.id ? 'page' : undefined}
              onClick={() => setActivePage(item.id)}
            >
              <span className="nav-icon-wrap">{item.icon(16)}</span>
              <span className="nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Quick actions */}
        <div className="top-actions">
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

          <div className="backup-wrap" ref={backupRef}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowBackup((v) => !v)}
              title="Backup & restore"
              aria-expanded={showBackup}
              aria-haspopup="dialog"
              aria-label="Backup and restore"
            >
              <CloudIcon />
            </button>
            {showBackup && (
              <div className="backup-popover" role="dialog" aria-label="Backup options">
                <p className="backup-pop-title">Cloud backup</p>
                {backupMessage && <p className="backup-pop-msg">{backupMessage}</p>}
                <div className="backup-pop-actions">
                  <button
                    type="button"
                    className="pop-btn"
                    onClick={() => { onBackup?.(); setShowBackup(false) }}
                  >
                    <CloudIcon /> Back up now
                  </button>
                  <button
                    type="button"
                    className="pop-btn"
                    onClick={() => { onRestore?.(); setShowBackup(false) }}
                  >
                    <RestoreIcon /> Restore
                  </button>
                </div>
                {!user && <p className="backup-pop-hint">Sign in with Google to enable cloud backup.</p>}
              </div>
            )}
          </div>

          <div className="backup-wrap" ref={accountRef}>
            <button
              type="button"
              className="icon-btn auth-button"
              onClick={() => (accountUser ? setShowAccount((v) => !v) : onOpenAuth?.())}
              title={accountUser ? `Signed in as ${accountUser.name || accountUser.email}` : 'Sign in / Create account'}
              aria-label={accountUser ? 'Account menu' : 'Sign in'}
              aria-expanded={accountUser ? showAccount : undefined}
              aria-haspopup={accountUser ? 'dialog' : undefined}
            >
              {accountUser ? (
                <span className="avatar-sm avatar-initials">{initials || 'U'}</span>
              ) : user?.photoURL ? (
                <img src={user.photoURL} alt="" className="avatar-sm" referrerPolicy="no-referrer" />
              ) : (
                <UserIcon />
              )}
            </button>
            {accountUser && showAccount && (
              <div className="backup-popover account-popover" role="dialog" aria-label="Account">
                <p className="account-pop-name">{accountUser.name}</p>
                <p className="account-pop-email">{accountUser.email}</p>
                <span className={`account-sync-badge ${syncError ? 'is-error' : ''}`}>
                  {syncError ? 'Sync issue' : syncMessage || 'Synced with backend'}
                </span>
                <div className="backup-pop-actions">
                  <button
                    type="button"
                    className="pop-btn"
                    onClick={() => { onSignOutAccount?.(); setShowAccount(false) }}
                  >
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
