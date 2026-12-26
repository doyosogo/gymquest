import { CalendarDays, Check, Dumbbell, Layers, Lock, Medal, Mountain, Trophy } from 'lucide-react'
import WeeklyTrainingGoal from '../components/WeeklyTrainingGoal.jsx'
import Icon from '../components/ui/Icon.jsx'
import Progress from '../components/ui/Progress.jsx'
import { usePersistence } from '../persistence/appContext.js'
import { achievementProgress, currentTrainingStreak, levelProgress } from '../utils/questUtils.js'
import { useTrainingClock } from '../utils/useTrainingClock.js'
import './Achievements.css'

const achievements = [
  ['first', 'First Quest', 'Complete your first workout.', Medal],
  ['levelFive', 'Level 5 Reached', 'Advance to training level 5.', Layers],
  ['streakSeven', '7-Day Streak', 'Train on seven consecutive local dates.', CalendarDays],
  ['exercisesHundred', '100 Exercises Completed', 'Record 100 exercise entries across your workouts.', Dumbbell],
  ['questsTen', 'Quest Grinder', 'Complete 10 workouts.', Trophy],
]
const number = new Intl.NumberFormat()

export default function Achievements() {
  const { view } = usePersistence()
  const { state } = view
  const xp = state.progression.xp
  const level = levelProgress(xp)
  const now = useTrainingClock()
  const streak = currentTrainingStreak(state, now)
  const progress = achievementProgress(state, now)
  const unlockedCount = Object.values(progress).filter(([current, target]) => current >= target).length

  return (
    <div className="quests">
      <header>
        <h1 className="gq-title">Quests</h1>
        <p className="gq-secondary">Track your training goals and milestones.</p>
      </header>

      <div className="quests-overview">
        <section className="quest-panel quest-level" aria-labelledby="quest-level">
          <div className="dash-heading">
            <h2 id="quest-level"><Icon as={Mountain} /> Level progression</h2>
            <span className="gq-meta gq-numeric">{number.format(xp)} lifetime XP</span>
          </div>
          <strong className="quest-metric gq-numeric">Level {number.format(level.level)}</strong>
          <Progress value={level.current} max={level.target} label="XP toward next level" />
          <p className="gq-meta gq-numeric">{level.current} / {level.target} XP · {level.remaining} XP to next level</p>
        </section>

        <WeeklyTrainingGoal className="quest-panel" />

        <section className="quest-panel quest-streak" aria-labelledby="quest-streak">
          <div className="dash-heading"><h2 id="quest-streak"><Icon as={CalendarDays} /> Current streak</h2></div>
          <strong className="quest-metric gq-numeric">{number.format(streak)} {streak === 1 ? 'day' : 'days'}</strong>
          <p className="gq-meta">{streak ? 'Consecutive training dates. Multiple workouts count as one day.' : 'Your next completed workout starts a new streak.'}</p>
        </section>
      </div>

      <section className="quests-achievements" aria-labelledby="achievement-title">
        <header className="dash-heading">
          <h2 id="achievement-title">Achievements</h2>
          <span className="gq-meta gq-numeric">{unlockedCount} / {achievements.length} unlocked</span>
        </header>
        <ul className="quest-collection">
          {achievements.map(([key, title, description, icon]) => {
            const [current, target] = progress[key]
            const unlocked = current >= target
            return (
              <li className="quest-panel quest-achievement" data-unlocked={unlocked} key={key}>
                <div className="dash-heading">
                  <h3><Icon as={icon} /> {title}</h3>
                  <span className="quest-lock gq-meta">
                    <Icon as={unlocked ? Check : Lock} /> {unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
                <p className="gq-meta">{description}</p>
                <div className="quest-achievement-progress">
                  <Progress value={current} max={target} label={`${title} progress`} />
                  <span className="gq-meta gq-numeric">{Math.min(current, target)} / {target}</span>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
