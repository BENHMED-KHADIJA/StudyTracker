# Rhythm Learning Dashboard

A personal learning rhythm dashboard with schedule tracking, course syllabus management, streak visualization, and Google Drive backup.

---

## 📁 Project Architecture & Directory Map

```text
src/
├── components/                      # Shared & Layout components
│   ├── common/                      # Generic reusable UI primitives
│   │   ├── PageHeading.jsx          # Header with title, subtitle, and action button
│   │   └── Stat.jsx                 # KPI stat card (value, note, and optional chart/donut)
│   └── layout/                      # Application shell components
│       ├── Sidebar.jsx              # Navigation sidebar & brand mark
│       └── Topbar.jsx               # Top bar (date, theme toggle, auth button, avatar)
│
├── features/                        # Domain-driven feature modules
│   ├── overview/                    # Overview dashboard tab
│   │   └── OverviewPage.jsx         # Hero, stat summary, weekly calendar, courses, & streak
│   │
│   ├── schedule/                    # Scheduling & time-blocking feature
│   │   ├── MySchedule.jsx           # "My schedule" full view (chronological session list)
│   │   └── components/
│   │       ├── ScheduleCalendar.jsx # Interactive 7-day drag & drop calendar grid
│   │       ├── SessionRow.jsx       # Individual session row with completion toggle & actions
│   │       └── BlockModal.jsx       # Modal dialog to add or edit study blocks & breaks
│   │
│   ├── courses/                     # Course & syllabus management feature
│   │   ├── Courses.jsx              # "My courses" page with course list and add actions
│   │   └── components/
│   │       ├── CourseCard.jsx       # Compact course card with progress bar
│   │       ├── EditableCourseCard.jsx # Full course editor card with live progress stats
│   │       └── SyllabusEditor.jsx   # Interactive syllabus bullet-point manager
│   │
│   └── insights/                    # Learning analytics & backup feature
│       ├── Insights.jsx             # "Insights" page with totals, focus time, & backup controls
│       └── components/
│           ├── StreakCard.jsx       # Consistency streak tracker
│           └── BackupCard.jsx       # Google Drive backup controls & status messaging
│
├── hooks/                           # Custom React hooks
│   ├── usePersistentState.js        # localStorage-synced state hook
│   ├── useSessions.js               # Schedule blocks, completion, week navigation & modal hook
│   ├── useCourses.js                # Courses CRUD & syllabus state management hook
│   └── useAuthBackup.js             # Firebase auth & Google Drive auto-sync hook
│
├── utils/                           # Helper utilities
│   ├── dateUtils.js                 # Date formatting, week calculations, calendar coordinate math
│   └── syllabusUtils.js             # Syllabus parsing and text-formatting utilities
│
├── data/                            # Default & mock data
│   └── initialData.js               # Initial sample courses and schedule blocks
│
├── lib/                             # External service integrations
│   └── firebase.js                  # Firebase Auth & Google Drive appdata backup
│
├── App.jsx                          # Root component: manages global state and active views
└── main.jsx                         # Application entry point
```

---

## 🛠 Available Scripts

- `npm run dev`: Start the Vite local development server.
- `npm run build`: Compile and bundle production assets with Vite.
- `npm run preview`: Preview the production build locally.
