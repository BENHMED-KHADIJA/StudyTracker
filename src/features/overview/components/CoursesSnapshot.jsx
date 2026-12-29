const COLOR_HEX = {
  mint: '#dbeee1',
  lav: '#e8e3f2',
  blush: '#f3ddd2',
  sky: '#d6eaf8',
  sand: '#f5edd6',
}

/** Compact per-course progress list (moved here from the old sidebar). */
export default function CoursesSnapshot({ courses, sessions, completed, onManage }) {
  if (!courses.length) return null

  const progress = (course) => {
    const own = sessions.filter((s) => s.courseId !== '' && s.courseId != null && String(s.courseId) === String(course.id) && s.kind !== 'break')
    if (!own.length) return 0
    return Math.round((own.filter((s) => completed.includes(s.id)).length / own.length) * 100)
  }

  return (
    <section className="courses-snapshot" aria-labelledby="courses-snapshot-title">
      <div className="snapshot-head">
        <h2 id="courses-snapshot-title">My courses</h2>
        <button type="button" className="text-action" onClick={onManage}>
          Manage ›
        </button>
      </div>
      <ul className="snapshot-list">
        {courses.map((course) => {
          const pct = progress(course)
          return (
            <li key={course.id} className="snapshot-item">
              <span
                className="snapshot-dot"
                style={{ '--dot-bg': COLOR_HEX[course.color] || COLOR_HEX.mint }}
                aria-hidden="true"
              >
                {course.icon}
              </span>
              <div className="snapshot-body">
                <div className="snapshot-line">
                  <span className="snapshot-name">{course.name}</span>
                  <span className="snapshot-pct">{pct}%</span>
                </div>
                <span className="snapshot-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${course.name} progress`}>
                  <i style={{ width: `${pct}%` }} />
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
