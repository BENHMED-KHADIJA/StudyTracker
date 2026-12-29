import { useCallback } from 'react'
import { usePersistentState } from './usePersistentState.js'

/**
 * Saved AI API keys. Kept in localStorage on this device so they survive
 * reloads and restarts. They are deliberately NOT part of the Google Drive
 * backup payload (see useAuthBackup) so a secret never leaves the browser
 * except in the request to its own provider.
 *
 * key = { id, provider, label, apiKey, model, enabled, status, lastError, lastUsed }
 * Array order = priority (first enabled key is tried first).
 */
const STORAGE_KEY = 'rhythm-ai-keys'

const newId = () => `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const maskKey = (apiKey = '') =>
  apiKey.length <= 10 ? '••••••' : `${apiKey.slice(0, 4)}…${apiKey.slice(-4)}`

export function useApiKeys() {
  const [keys, setKeys] = usePersistentState(STORAGE_KEY, [])

  const addKey = useCallback(
    ({ provider, label, apiKey, model }) => {
      const clean = apiKey.trim()
      if (!clean) return { ok: false, error: 'Paste your API key first.' }
      if (keys.some((k) => k.apiKey === clean)) return { ok: false, error: 'That key is already saved.' }
      setKeys((prev) => [
        ...prev,
        {
          id: newId(),
          provider,
          label: label.trim(),
          apiKey: clean,
          model: model.trim(),
          enabled: true,
          status: 'untested',
          lastError: '',
          lastUsed: 0,
        },
      ])
      // Ask the browser not to evict this origin's storage under pressure.
      navigator.storage?.persist?.().catch(() => {})
      return { ok: true }
    },
    [keys, setKeys]
  )

  const patchKey = useCallback(
    (id, patch) => setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, ...patch } : k))),
    [setKeys]
  )

  const removeKey = useCallback((id) => setKeys((prev) => prev.filter((k) => k.id !== id)), [setKeys])

  const makePrimary = useCallback(
    (id) =>
      setKeys((prev) => {
        const target = prev.find((k) => k.id === id)
        return target ? [target, ...prev.filter((k) => k.id !== id)] : prev
      }),
    [setKeys]
  )

  // Records the outcome of a request so the list can show a live status.
  const recordResult = useCallback(
    (id, { ok, error, invalid }) =>
      patchKey(id, ok
        ? { status: 'ok', lastError: '', lastUsed: Date.now() }
        : { status: invalid ? 'invalid' : 'error', lastError: error || '' }),
    [patchKey]
  )

  const usableKeys = keys.filter((k) => k.enabled && k.status !== 'invalid')

  return { keys, usableKeys, addKey, patchKey, removeKey, makePrimary, recordResult }
}
