export default function CourseCard({ course, sessions = [], completed = [] }) {
  // Find study sessions explicitly linked to this course
  const linkedSessions = sessions.filter(
    (s) =>
      s.kind !== 'break' &&
      s.courseId !== '' &&
      s.courseId != null &&
      String(s.courseId) === String(course.id)
  )

  const completedCount = linkedSessions.filter((s) => completed.includes(s.id)).length

  // Calculate live progress if linked sessions exist, else fallback to course's static progress
  const progress = linkedSessions.length
    ? Math.round((completedCount / linkedSessions.length) * 100)
    : (course.progress ?? 0)

  return (
    <article className="course">
      <div className={`course-icon ${course.color}`}>{course.icon}</div>
      <div>
        <h3>{course.name}</h3>
        <p>{course.goal ?? course.detail}</p>
      </div>
      <div className="course-progress">
        <div className="tiny-track">
          <i style={{ width: `${progress}%` }} />
        </div>
        {progress}%
      </div>
    </article>
  )
}
