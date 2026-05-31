import { useEffect, useState } from 'react'
import {
  getFromStorage,
  saveToStorage,
  getNumberFromStorage,
  saveNumberToStorage,
} from '../utils/storage'
import { updatePersonalRecords } from '../utils/prUtils'

function WorkoutLog() {
  const [workouts, setWorkouts] = useState([])
  const [exerciseLogs, setExerciseLogs] = useState({})

  useEffect(() => {
    const savedWorkouts = getFromStorage('workouts')
    setWorkouts(savedWorkouts)
  }, [])

  function updateExerciseLog(workoutId, index, field, value) {
    const key = `${workoutId}-${index}`

    setExerciseLogs((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }))
  }

  function completeWorkout(workout) {
    const loggedExercises = workout.exercises
      .map((exercise, index) => {
        const key = `${workout.id}-${index}`
        const log = exerciseLogs[key]

        if (!log?.sets || !log?.reps || !log?.weight) {
          return null
        }

        return {
          name: exercise.name,
          target: exercise.target,
          equipment: exercise.equipment,
          sets: Number(log.sets),
          reps: Number(log.reps),
          weight: Number(log.weight),
          volume: Number(log.sets) * Number(log.reps) * Number(log.weight),
        }
      })
      .filter(Boolean)

    if (loggedExercises.length === 0) {
      alert('Log at least one exercise first.')
      return
    }

    const completedCount = loggedExercises.length
    const fullWorkoutBonus =
      completedCount === workout.exercises.length ? 50 : 0

    const xpEarned = completedCount * 10 + fullWorkoutBonus

    const currentXP = getNumberFromStorage('xp')
    saveNumberToStorage('xp', currentXP + xpEarned)

    const completedWorkouts = getFromStorage('completedWorkouts')

    const totalVolume = loggedExercises.reduce(
      (sum, exercise) => sum + exercise.volume,
      0
    )

    const completedWorkout = {
      id: Date.now(),
      workoutName: workout.name,
      exercisesCompleted: completedCount,
      totalExercises: workout.exercises.length,
      loggedExercises,
      totalVolume,
      xpEarned,
      date: new Date().toISOString(),
    }

    saveToStorage('completedWorkouts', [
      ...completedWorkouts,
      completedWorkout,
    ])

    const newPRs = updatePersonalRecords(loggedExercises)

    const today = new Date().toDateString()
    const lastWorkoutDate = localStorage.getItem('lastWorkoutDate')
    let currentStreak = getNumberFromStorage('streak')

    if (lastWorkoutDate) {
      const lastDate = new Date(lastWorkoutDate)
      const diffDays =
        (new Date(today) - lastDate) / (1000 * 60 * 60 * 24)

      if (diffDays === 1) {
        currentStreak += 1
      } else if (diffDays > 1) {
        currentStreak = 1
      }
    } else {
      currentStreak = 1
    }

    saveNumberToStorage('streak', currentStreak)
    localStorage.setItem('lastWorkoutDate', today)

    if (newPRs.length > 0) {
      alert(
        `Quest completed! +${xpEarned} XP\n\n🔥 New Personal Record!\n${newPRs
          .map((pr) => pr.name)
          .join('\n')}`
      )
    } else {
      alert(`Quest completed! +${xpEarned} XP`)
    }

    setExerciseLogs({})
  }

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Workout Log</h1>

      {workouts.length === 0 ? (
        <p className="text-slate-400">
          No workouts created yet. Create your first workout first.
        </p>
      ) : (
        <div className="grid gap-4">
          {workouts.map((workout) => (
            <div
              key={workout.id}
              className="rounded-xl border border-slate-800 bg-slate-900 p-5"
            >
              <h2 className="text-xl font-bold">{workout.name}</h2>

              <div className="mt-4 grid gap-4">
                {workout.exercises.map((exercise, index) => {
                  const key = `${workout.id}-${index}`

                  return (
                    <div key={key} className="rounded-lg bg-slate-800 p-4">
                      <h3 className="font-semibold capitalize">
                        {exercise.name}
                      </h3>

                      <p className="text-sm capitalize text-slate-400">
                        {exercise.target} • {exercise.equipment}
                      </p>

                      <div className="mt-3 grid gap-3 md:grid-cols-3">
                        <input
                          type="number"
                          placeholder="Sets"
                          value={exerciseLogs[key]?.sets || ''}
                          onChange={(e) =>
                            updateExerciseLog(
                              workout.id,
                              index,
                              'sets',
                              e.target.value
                            )
                          }
                          className="rounded bg-slate-900 p-2"
                        />

                        <input
                          type="number"
                          placeholder="Reps"
                          value={exerciseLogs[key]?.reps || ''}
                          onChange={(e) =>
                            updateExerciseLog(
                              workout.id,
                              index,
                              'reps',
                              e.target.value
                            )
                          }
                          className="rounded bg-slate-900 p-2"
                        />

                        <input
                          type="number"
                          placeholder="Weight (kg)"
                          value={exerciseLogs[key]?.weight || ''}
                          onChange={(e) =>
                            updateExerciseLog(
                              workout.id,
                              index,
                              'weight',
                              e.target.value
                            )
                          }
                          className="rounded bg-slate-900 p-2"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              <button
                onClick={() => completeWorkout(workout)}
                className="mt-4 rounded bg-green-600 px-4 py-2 font-medium"
              >
                Complete Quest
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default WorkoutLog