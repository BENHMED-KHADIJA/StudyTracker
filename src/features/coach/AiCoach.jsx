import { useMemo } from 'react'
import PageHeading from '../../components/common/PageHeading.jsx'
import AiHighlightsCard from './components/AiHighlightsCard.jsx'
import AiCoachCard from './components/AiCoachCard.jsx'
import ApiKeysCard from './components/ApiKeysCard.jsx'
import { RANGES, buildInsights } from '../../utils/insightsUtils.js'
import { calculateStreak } from '../../utils/streakUtils.js'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { useApiKeys } from '../../hooks/useApiKeys.js'
import { useCoachAnalysis } from '../../hooks/useCoachAnalysis.js'

export default function AiCoach({
  sessions,
  completed,
  courses = [],
  tasks = [],
  dailyGoalMinutes = 60,
  onSuggestBlock,
}) {
  const apiKeys = useApiKeys()
  const [days, setDays] = usePersistentState('rhythm-coach-range', 30)

  const data = useMemo(
    () => buildInsights({ sessions, completed, courses, tasks, days, goal: dailyGoalMinutes }),
    [sessions, completed, courses, tasks, days, dailyGoalMinutes]
  )
  const streak = calculateStreak(sessions, completed)

  const coach = useCoachAnalysis({ data, sessions, completed, courses, tasks, streak, days, apiKeys })

  return (
    <>
      <PageHeading
        title="AI coach"
        description="Reads your habits, then writes highlights, a plan, recalls and improvements."
      />

      <div className="ins-toolbar">
        <div className="ins-range" role="group" aria-label="Period the coach looks at">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              className={days === r.id ? 'active' : ''}
              aria-pressed={days === r.id}
              onClick={() => setDays(r.id)}
            >
              Last {r.label}
            </button>
          ))}
        </div>
        <button className="add-btn ai-analyze" onClick={coach.analyze} disabled={!coach.canAnalyze}>
          {coach.loading ? 'Analyzing…' : coach.reply ? 'Analyze again' : 'Analyze my rhythm'}
        </button>
      </div>

      {coach.error && <p className="ai-error" role="alert">{coach.error}</p>}

      <div className="ins-grid">
        <AiHighlightsCard coach={coach} days={days} />
      </div>

      <AiCoachCard reply={coach.reply} courses={courses} onSuggestBlock={onSuggestBlock} />

      <div className="ins-grid">
        <ApiKeysCard apiKeys={apiKeys} />
      </div>
    </>
  )
}
