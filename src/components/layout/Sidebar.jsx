import { useState, useEffect } from 'react'

// Minimal SVG icon set — all 16×16 viewBox
const NAV_ICONS = {
  Overview: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="1" width="6" height="6" rx="1.5" />
      <rect x="9" y="1" width="6" height="6" rx="1.5" />
      <rect x="1" y="9" width="6" height="6" rx="1.5" />
      <rect x="9" y="9" width="6" height="6" rx="1.5" />
    </svg>
  ),
  'My schedule': (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <rect x="1" y="3" width="14" height="12" rx="2" />
      <line x1="5" y1="1" x2="5" y2="5" />
      <line x1="11" y1="1" x2="11" y2="5" />
      <line x1="1" y1="7" x2="15" y2="7" />
    </svg>
  ),
  Courses: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M1 12V4l7-3 7 3v8" />
      <rect x="5" y="8" width="6" height="7" rx="1" />
    </svg>
  ),
  Tasks: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <polyline points="3,8 6,11 13,4" />
      <rect x="1" y="1" width="14" height="14" rx="2" />
    </svg>
  ),
  Insights: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <line x1="1" y1="15" x2="15" y2="15" />
      <polyline points="2,12 6,7 10,10 14,4" />
    </svg>
  ),
}

const NAV_ITEMS = ['Overview', 'My schedule', 'Courses', 'Tasks', 'Insights']

const COLOR_HEX = {
  mint:  '#dbeee1',
  lav:   '#e8e3f2',
  blush: '#f3ddd2',
  sky:   '#d6eaf8',
  sand:  '#f5edd6',
}

const QUOTES = [
  { text: 'Small disciplines repeated with consistency lead to great achievements.', author: 'John C. Maxwell' },
  { text: 'An investment in knowledge pays the best interest.', author: 'Benjamin Franklin' },
  { text: 'Education is not the filling of a pail, but the lighting of a fire.', author: 'W.B. Yeats' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'It does not matter how slowly you go as long as you do not stop.', author: 'Confucius' },
  { text: 'The beautiful thing about learning is that no one can take it away from you.', author: 'B.B. King' },
  { text: 'Study while others are sleeping.', author: 'William Arthur Ward' },
  { text: 'Learning is not attained by chance — it must be sought with ardor.', author: 'Abigail Adams' },
]

export default function Sidebar({ activePage, setActivePage, courses = [], sessions = [], completed = [] }) {
  const [quoteIndex, setQuoteIndex] = useState(() => Math.floor(Math.random() * QUOTES.length))

  useEffect(() => {
    const id = setInterval(() => setQuoteIndex((p) => (p + 1) % QUOTES.length), 60_000)
    return () => clearInterval(id)
  }, [])

  const quote = QUOTES[quoteIndex]

  // Per-course progress from sessions
  const courseProgress = (course) => {
    const cs = sessions.filter((s) => Number(s.courseId) === course.id && s.kind !== 'break')
    if (!cs.length) return 0
    return Math.round((cs.filter((s) => completed.includes(s.id)).length / cs.length) * 100)
  }

  return (
    <aside>
      {/* Brand */}
      <div className="brand">
        <span className="brand-mark">r</span>
        rhythm
      </div>

      {/* Nav links */}
      <nav>
        {NAV_ITEMS.map((page) => (
          <button
            key={page}
            className={`nav-link ${activePage === page ? 'active' : ''}`}
            onClick={() => setActivePage(page)}
          >
            <span className="nav-icon-wrap">{NAV_ICONS[page]}</span>
            {page}
          </button>
        ))}
      </nav>

      {/* ── My courses panel ──────────────────── */}
      {courses.length > 0 && (
        <div className="sidebar-courses">
          <div className="sidebar-courses-head">
            <p className="sidebar-section-label">My courses</p>
            <button
              type="button"
              className="sidebar-courses-link"
              onClick={() => setActivePage('Courses')}
            >
              Manage ›
            </button>
          </div>
          <ul className="sidebar-course-list">
            {courses.map((course) => {
              const pct = courseProgress(course)
              return (
                <li key={course.id}>
                  <button
                    type="button"
                    className="sidebar-course-item"
                    onClick={() => setActivePage('Courses')}
                    title={`${course.name} — ${pct}% complete`}
                  >
                    <span
                      className="sidebar-course-dot"
                      style={{ background: COLOR_HEX[course.color] || COLOR_HEX.mint }}
                    />
                    <span className="sidebar-course-name">{course.name}</span>
                    <span className="sidebar-course-pct">{pct}%</span>
                  </button>
                  <span className="sidebar-course-track">
                    <i style={{ width: `${pct}%` }} />
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {/* Quote */}
      <div className="quote">
        "{quote.text}"
        <strong>— {quote.author}</strong>
      </div>
    </aside>
  )
}
