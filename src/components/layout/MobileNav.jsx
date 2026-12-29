import { NAV_ITEMS } from './navConfig.jsx'

/** Bottom tab bar — only visible on narrow screens (see layout.css). */
export default function MobileNav({ activePage, setActivePage }) {
  return (
    <nav className="mobile-nav" aria-label="Primary">
      {NAV_ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={activePage === item.id ? 'active' : ''}
          aria-current={activePage === item.id ? 'page' : undefined}
          onClick={() => setActivePage(item.id)}
        >
          <span className="nav-icon-wrap">{item.icon(20)}</span>
          {item.label}
        </button>
      ))}
    </nav>
  )
}
