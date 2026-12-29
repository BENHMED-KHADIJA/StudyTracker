import CountUpText from '../../../fx/CountUpText.jsx'
import { PinButton } from '../../overview/widgets/OverviewWidgets.jsx'

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export default function StreakCard({ currentStreak = 0, weekDayStatus = [], widgetId }) {
  const isStreakActive = currentStreak > 0

  return (
    <article className="streak">
      <PinButton widgetId={widgetId} className="pin-corner on-dark" />
      <h2>{isStreakActive ? 'Momentum in motion' : 'Your rhythm starts today'}</h2>
      <p>
        {isStreakActive
          ? `${currentStreak} day streak! Keep showing up.`
          : 'Complete your first study block to begin a streak.'}
      </p>

      <div className="streak-number">
        <CountUpText text={String(currentStreak)} />{' '}
        <small>{currentStreak === 1 ? 'day streak' : 'days streak'}</small>
      </div>

      <div className="streak-days">
        {DAYS.map((day, index) => {
          const isDone = Boolean(weekDayStatus[index])
          return (
            <span
              key={`${day}-${index}`}
              className={isDone ? 'done' : ''}
              title={`${day}: ${isDone ? 'Completed session' : 'Incomplete'}`}
            >
              {day}
            </span>
          )
        })}
      </div>
    </article>
  )
}
