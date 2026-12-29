// Minimal & Calm accent per course colour token — derived from the palette.
export const COURSE_ACCENT = {
  mint: '#9ca181',
  lav: '#a5afb0',
  blush: '#c9a892',
  sky: '#87989b',
  sand: '#a39183',
}
export const NO_COURSE_ACCENT = '#a39183'
export const accentFor = (course) => (course ? COURSE_ACCENT[course.color] || COURSE_ACCENT.mint : NO_COURSE_ACCENT)

// Course colour token → schedule block type, so blocks render in the course's colour.
export const COLOR_TO_TYPE = { mint: 'quran', lav: 'arabic', blush: 'design', sky: 'focus', sand: 'focus' }
