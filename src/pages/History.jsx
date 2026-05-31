import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

function History() {
  const [completedWorkouts, setCompletedWorkouts] = useState([])

  useEffect(() => {
    const saved =
      JSON.parse(localStorage.getItem('completedWorkouts')) || []

    setCompletedWorkouts(saved.slice().reverse())
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <h1 className="mb-6 text-3xl font-bold">Workout History</h1>

      {completedWorkouts.length === 0 ? (
        <p className="text-slate-400">No completed workouts yet.</p>
      ) : (
        <div className="grid gap-5">
          {completedWorkouts.map((workout) => (
            <div
              key={workout.id}
              className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 shadow-lg shadow-blue-950/10 backdrop-blur"
            >
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-xl font-bold">{workout.workoutName}</h2>
                  <p className="text-sm text-slate-400">
                    {new Date(workout.date).toLocaleDateString()} • +{workout.xpEarned} XP
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm">
                  Total Volume: {workout.totalVolume || 0} kg
                </div>
              </div>

              <div className="mt-4 grid gap-3">
                {workout.loggedExercises?.map((exercise, index) => (
                  <div
                    key={index}
                    className="rounded-xl bg-slate-800/80 p-3"
                  >
                    <p className="font-semibold capitalize">{exercise.name}</p>

                    <p className="mt-1 text-sm text-slate-400 capitalize">
                      {exercise.target} • {exercise.equipment}
                    </p>

                    <p className="mt-2 text-sm text-slate-300">
                      {exercise.sets} sets × {exercise.reps} reps × {exercise.weight} kg
                    </p>

                    <p className="text-sm text-yellow-400">
                      Volume: {exercise.volume} kg
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  )
}

export default History