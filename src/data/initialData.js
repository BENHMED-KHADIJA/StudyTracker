import { addDays, dateKey, startOfWeek } from '../utils/dateUtils.js'

export const initialSessions = [
  ['Qur’an study', '07:30', 30, 0, 'quran', 1],
  ['Qur’an study', '07:30', 30, 2, 'quran', 1],
  ['Qur’an study', '07:30', 30, 4, 'quran', 1],
  ['Deep focus', '12:30', 45, 1, 'focus', null],
  ['Deep focus', '12:30', 45, 3, 'focus', null],
  ['Arabic foundations', '18:00', 40, 1, 'arabic', 2],
  ['Course project', '18:15', 45, 2, 'design', 3],
  ['Arabic foundations', '18:00', 40, 4, 'arabic', 2],
].map(([title, time, length, day, type, courseId], id) => ({
  id,
  title,
  time,
  length,
  date: dateKey(addDays(startOfWeek(), day)),
  type,
  courseId: courseId ?? '',
}))

export const initialCourses = [
  {
    id: 1,
    icon: '\u2637',
    color: 'mint',
    name: 'Qur\u2019an & Tajweed',
    goal: 'Strengthen recitation and memorisation',
    chapters: [
      {
        title: 'Foundations',
        titles: [
          { text: 'Tajweed fundamentals', done: false },
          { text: 'Surah memorisation', done: false },
        ],
      },
      {
        title: 'Daily Practice',
        titles: [
          { text: 'Daily review', done: false },
        ],
      },
    ],
    progress: 0,
  },
  {
    id: 2,
    icon: '\u0623',
    color: 'lav',
    name: 'Arabic Foundations',
    goal: 'Build grammar and vocabulary confidence',
    chapters: [
      {
        title: 'Writing System',
        titles: [
          { text: 'Alphabet', done: false },
        ],
      },
      {
        title: 'Language Skills',
        titles: [
          { text: 'Core grammar', done: false },
          { text: 'Vocabulary practice', done: false },
        ],
      },
    ],
    progress: 0,
  },
  {
    id: 3,
    icon: '\u2726',
    color: 'blush',
    name: 'Design Fundamentals',
    goal: 'Finish the self-paced design course',
    chapters: [
      {
        title: 'Core Concepts',
        titles: [
          { text: 'Visual hierarchy', done: false },
          { text: 'Layout', done: false },
        ],
      },
      {
        title: 'Capstone',
        titles: [
          { text: 'Final project', done: false },
        ],
      },
    ],
    progress: 0,
  },
]