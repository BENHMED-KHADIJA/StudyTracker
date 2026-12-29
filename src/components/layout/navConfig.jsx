// Single source of truth for primary navigation (desktop header + mobile bar).

const Svg = ({ size = 16, children }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

export const NAV_ITEMS = [
  {
    id: 'Overview',
    label: 'Overview',
    icon: (size) => (
      <Svg size={size}>
        <rect x="1" y="1" width="6" height="6" rx="1.5" />
        <rect x="9" y="1" width="6" height="6" rx="1.5" />
        <rect x="1" y="9" width="6" height="6" rx="1.5" />
        <rect x="9" y="9" width="6" height="6" rx="1.5" />
      </Svg>
    ),
  },
  {
    id: 'My schedule',
    label: 'Schedule',
    icon: (size) => (
      <Svg size={size}>
        <rect x="1" y="3" width="14" height="12" rx="2" />
        <line x1="5" y1="1" x2="5" y2="5" />
        <line x1="11" y1="1" x2="11" y2="5" />
        <line x1="1" y1="7" x2="15" y2="7" />
      </Svg>
    ),
  },
  {
    id: 'Courses',
    label: 'Courses',
    icon: (size) => (
      <Svg size={size}>
        <path d="M1 12V4l7-3 7 3v8" />
        <rect x="5" y="8" width="6" height="7" rx="1" />
      </Svg>
    ),
  },
  {
    id: 'Tasks',
    label: 'Tasks',
    icon: (size) => (
      <Svg size={size}>
        <polyline points="3,8 6,11 13,4" />
        <rect x="1" y="1" width="14" height="14" rx="2" />
      </Svg>
    ),
  },
  {
    id: 'Insights',
    label: 'Insights',
    icon: (size) => (
      <Svg size={size}>
        <line x1="1" y1="15" x2="15" y2="15" />
        <polyline points="2,12 6,7 10,10 14,4" />
      </Svg>
    ),
  },
  {
    id: 'AI coach',
    label: 'AI coach',
    icon: (size) => (
      <Svg size={size}>
        <path d="M8 1.5l1.6 3.9 3.9 1.6-3.9 1.6L8 12.5 6.4 8.6 2.5 7l3.9-1.6L8 1.5z" />
        <path d="M13 11.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z" />
      </Svg>
    ),
  },
]
