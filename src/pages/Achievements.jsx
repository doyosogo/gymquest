import { usePersistence } from '../persistence/appContext.js'
import { achievementEligibility } from '../utils/questUtils.js'

function Achievements() {
  const { view } = usePersistence()
  const eligible = achievementEligibility(view.state)

  const achievements = [
    {
      title: 'First Quest',
      description: 'Complete your first workout.',
      unlocked: eligible.first,
    },
    {
      title: 'Level 5 Reached',
      description: 'Reach level 5.',
      unlocked: eligible.levelFive,
    },
    {
      title: '7-Day Streak',
      description: 'Maintain a 7-day workout streak.',
      unlocked: eligible.streakSeven,
    },
    {
      title: '100 Exercises Completed',
      description: 'Complete 100 exercises across all workouts.',
      unlocked: eligible.exercisesHundred,
    },
    {
      title: 'Quest Grinder',
      description: 'Complete 10 workouts.',
      unlocked: eligible.questsTen,
    },
  ]

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Achievements</h1>

      <div className="grid gap-4 md:grid-cols-2">
        {achievements.map((achievement) => (
          <div
            key={achievement.title}
            className={`rounded-xl border p-5 ${
              achievement.unlocked
                ? 'border-green-500 bg-green-950/30'
                : 'border-slate-800 bg-slate-900'
            }`}
          >
            <h2 className="text-xl font-bold">
              {achievement.unlocked ? '🏆 ' : '🔒 '}
              {achievement.title}
            </h2>

            <p className="mt-2 text-slate-400">{achievement.description}</p>

            <p className="mt-3 text-sm font-semibold">
              {achievement.unlocked ? 'Unlocked' : 'Locked'}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default Achievements