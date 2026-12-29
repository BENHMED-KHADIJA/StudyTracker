import { useEffect, useState } from 'react'

/**
 * Custom React hook that syncs state with window.localStorage.
 *
 * @param {string} key - The localStorage key
 * @param {any} initialValue - Fallback value if no stored value is found
 */
export function usePersistentState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored !== null ? JSON.parse(stored) : initialValue
    } catch {
      return initialValue
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch (err) {
      console.error(`Error saving state to localStorage for "${key}":`, err)
    }
  }, [key, value])

  return [value, setValue]
}
