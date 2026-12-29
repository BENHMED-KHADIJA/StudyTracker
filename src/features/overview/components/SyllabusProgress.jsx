import { chapterStats } from '../../../utils/chapterUtils.js'
import { accentFor } from '../../../utils/courseColors.js'

/** Per-course chapter completion: titles ticked off vs titles listed. */
export default function ChapterProgress({ courses = [], onManage }) {
  const rows = courses.map((course) => {
    const { total, done, pct } = chapterStats(course.chapters)
    return { course, total, done, pct }
  })
  const withTitles  = rows.filter((r) => r.total > 0)
  const totalTitles = withTitles.reduce((t, r) => t + r.total, 0)
  const totalDone   = withTitles.reduce((t, r) => t + r.done, 0)
  const overall     = totalTitles ? Math.round((totalDone / totalTitles) * 100) : 0

  return (
    <section className="courses-snapshot syllabus-progress" aria-labelledby="chapter-progress-title">
      <div className="snapshot-head">
        <div>
          <h2 id="chapter-progress-title">Chapter progress</h2>
          {totalTitles > 0 && (
            <p className="section-label">{totalDone} of {totalTitles} titles done · {overall}%</p>
          )}
        </div>
        {onManage && (
          <button type="button" className="text-action" onClick={onManage}>Manage ›</button>
        )}
      </div>

      {courses.length === 0 && (
        <p className="ins-empty">Add a course and its chapters to track progress here.</p>
      )}
      {courses.length > 0 && withTitles.length === 0 && (
        <p className="ins-empty">None of your courses has chapters yet. Add them on the Courses page.</p>
      )}

      <ul className="snapshot-list">
        {withTitles.map(({ course, total, done, pct }) => (
          <li key={course.id} className="snapshot-item">
            <span className="snapshot-dot" style={{ '--dot-bg': accentFor(course) }} aria-hidden="true">{course.icon}</span>
            <div className="snapshot-body">
              <div className="snapshot-line">
                <span className="snapshot-name">{course.name}</span>
                <span className="snapshot-pct">{done}/{total} titles · {pct}%</span>
              </div>
              <span
                className="snapshot-track"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${course.name} chapter progress`}
              >
                <i style={{ width: `${pct}%` }} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
