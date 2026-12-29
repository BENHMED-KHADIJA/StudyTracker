import { useCallback, useState } from 'react'
import { runWithKeys, PROVIDERS } from '../lib/aiProviders.js'
import { COACH_SYSTEM, buildCoachContext, parseCoachReply } from '../utils/aiCoach.js'
import { usePersistentState } from './usePersistentState.js'

/**
 * Runs the AI coach and keeps the latest analysis (highlights, plan, recalls,
 * improvements) so it is still there after a reload. One request produces all
 * of it, so every card on the AI coach page shares this state.
 */
export function useCoachAnalysis({ data, sessions, completed, courses, tasks, streak, days, apiKeys }) {
  const { usableKeys, keys, recordResult } = apiKeys
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = usePersistentState('rhythm-ai-last', null)

  const analyze = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const context = buildCoachContext({ data, sessions, completed, courses, tasks, streak, days })
      const prompt = `Learner snapshot (last ${days} days):\n${JSON.stringify(context)}`
      const { text, key } = await runWithKeys(usableKeys, { system: COACH_SYSTEM, prompt, json: true }, recordResult)
      const reply = parseCoachReply(text, courses, context.today)
      setSaved({
        reply,
        at: Date.now(),
        days,
        via: `${PROVIDERS[key.provider].short} · ${key.model || PROVIDERS[key.provider].defaultModel}`,
      })
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }, [data, sessions, completed, courses, tasks, streak, days, usableKeys, recordResult, setSaved])

  return {
    reply: saved?.reply || null,
    saved,
    loading,
    error,
    analyze,
    noKeys: keys.length === 0,
    nothingUsable: keys.length > 0 && usableKeys.length === 0,
    canAnalyze: usableKeys.length > 0 && !loading,
  }
}
