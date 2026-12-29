import { createContext, useCallback, useContext, useMemo } from 'react'
import { usePersistentState } from './usePersistentState.js'

/**
 * Which widgets the person chose to show on the Overview page.
 * Empty by default — stats and charts live in Insights until they are added.
 * The array order is the display order.
 */
const STORAGE_KEY = 'rhythm-overview-widgets'

const WidgetsContext = createContext(null)

function useWidgetState() {
  const [ids, setIds] = usePersistentState(STORAGE_KEY, [])

  const has = useCallback((id) => ids.includes(id), [ids])
  const add = useCallback((id) => setIds((prev) => (prev.includes(id) ? prev : [...prev, id])), [setIds])
  const remove = useCallback((id) => setIds((prev) => prev.filter((x) => x !== id)), [setIds])
  const toggle = useCallback(
    (id) => setIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    [setIds]
  )
  const move = useCallback(
    (id, direction) =>
      setIds((prev) => {
        const from = prev.indexOf(id)
        const to = from + direction
        if (from === -1 || to < 0 || to >= prev.length) return prev
        const next = [...prev]
        ;[next[from], next[to]] = [next[to], next[from]]
        return next
      }),
    [setIds]
  )
  const clear = useCallback(() => setIds([]), [setIds])

  return useMemo(() => ({ ids, has, add, remove, toggle, move, clear }), [ids, has, add, remove, toggle, move, clear])
}

export function OverviewWidgetsProvider({ children }) {
  const value = useWidgetState()
  return <WidgetsContext.Provider value={value}>{children}</WidgetsContext.Provider>
}

/** Returns null outside the provider so cards still render (without a pin). */
export const useOverviewWidgets = () => useContext(WidgetsContext)
