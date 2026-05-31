import { useEffect, useState } from 'react'

function Achievements() {
  const [xp, setXp] = useState(0)
  const [streak, setStreak] = useState(0)
  const [completedWorkouts, setCompletedWorkouts] = useState([])

  useEffect(() => {
    setXp(Number(localStorage.getItem('xp')) || 0)
    setStreak(Number(localStorage.getItem('streak')) || 0)

    const savedCompleted =
      JSON.parse(localStorage.getItem('completedWorkouts')) || []

    setCompletedWorkouts(savedCompleted)
  }, [])

  const level = Math.floor(xp / 100) + 1
  const totalWorkouts = completedWorkouts.length
  const totalExercises = completedWorkouts.reduce(
    (sum, workout) => sum + workout.exercisesCompleted,
    0
  )

  const achievements = [
    {
      title: 'First Quest',
      description: 'Complete your first workout.',
      unlocked: totalWorkouts >= 1,
    },
    {
      title: 'Level 5 Reached',
      description: 'Reach level 5.',
      unlocked: level >= 5,
    },
    {
      title: '7-Day Streak',
      description: 'Maintain a 7-day workout streak.',
      unlocked: streak >= 7,
    },
    {
      title: '100 Exercises Completed',
      description: 'Complete 100 exercises across all workouts.',
      unlocked: totalExercises >= 100,
    },
    {
      title: 'Quest Grinder',
      description: 'Complete 10 workouts.',
      unlocked: totalWorkouts >= 10,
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