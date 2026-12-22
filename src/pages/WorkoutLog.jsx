import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ExerciseModal from '../components/ExerciseModal.jsx'
import { usePersistence, persistenceMessage } from '../persistence/appContext.js'
import { createEntityId } from '../persistence/completion.js'

function WorkoutLog() {
  const { view, store } = usePersistence()
  const [params] = useSearchParams()
  const selected = view.state.routines.find(routine => routine.id === params.get('routine'))
  const workouts = selected ? [selected] : view.state.routines
  const [exerciseLogs, setExerciseLogs] = useState({})
  const [feedback, setFeedback] = useState(null)
  const [selectedExercise, setSelectedExercise] = useState(null)
  const [saving, setSaving] = useState(false)
  const pending = useRef(false)
  const attempts = useRef(new Map())

  function updateExerciseLog(workoutId, entryId, field, value) {
    setExerciseLogs(previous => ({
      ...previous,
      [workoutId]: {
        ...previous[workoutId],
        [entryId]: { ...previous[workoutId]?.[entryId], [field]: value },
      },
    }))
  }

  async function completeWorkout(workout) {
    if (pending.current) return
    pending.current = true
    setSaving(true)
    const id = attempts.current.get(workout.id) ?? createEntityId()
    attempts.current.set(workout.id, id)
    const result = await store.completeWorkout(view.revision, {
      id, routineId: workout.id, logs: exerciseLogs[workout.id] ?? {},
    })
    setFeedback(result.ok
      ? { ok: true, text: `Quest completed! +${result.session.xpEarned} XP` }
      : { ok: false, text: persistenceMessage(result.code) })
    if (result.ok || result.code === 'already-completed') {
      setExerciseLogs(previous => {
        const next = { ...previous }
        delete next[workout.id]
        return next
      })
      attempts.current.delete(workout.id)
    }
    pending.current = false
    setSaving(false)
  }

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Workout Log</h1>

      {selected && <Link className="gq-button mb-4" data-variant="secondary" to="/workout-log">All routines</Link>}
      {feedback && <p className="mb-4" role={feedback.ok ? 'status' : 'alert'}>{feedback.text}</p>}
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
                {workout.entries.map(({ id, exercise, catalog }) => {
                  const log = exerciseLogs[workout.id]?.[id]

                  return (
                    <div key={id} className="rounded-lg bg-slate-800 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="min-w-0 font-semibold capitalize">{exercise.name}</h3>
                        <button type="button" aria-label={`Details for ${exercise.name}`}
                          onClick={() => setSelectedExercise({ ...catalog, ...exercise })}
                          className="min-h-11 shrink-0 rounded bg-slate-700 px-3 py-1 text-sm">More Info</button>
                      </div>

                      <p className="text-sm capitalize text-slate-400">
                        {exercise.target} • {exercise.equipment}
                      </p>

                      <div className="mt-3 grid gap-3 md:grid-cols-3">
                        <input
                          type="number"
                          placeholder="Sets"
                          aria-label="Sets"
                          disabled={saving}
                          value={log?.sets || ''}
                          onChange={(e) =>
                            updateExerciseLog(
                              workout.id,
                              id,
                              'sets',
                              e.target.value
                            )
                          }
                          className="min-h-11 min-w-0 rounded bg-slate-900 p-2"
                        />

                        <input
                          type="number"
                          placeholder="Reps"
                          aria-label="Reps"
                          disabled={saving}
                          value={log?.reps || ''}
                          onChange={(e) =>
                            updateExerciseLog(
                              workout.id,
                              id,
                              'reps',
                              e.target.value
                            )
                          }
                          className="min-h-11 min-w-0 rounded bg-slate-900 p-2"
                        />

                        <input
                          type="number"
                          placeholder="Weight (kg)"
                          aria-label="Weight (kg)"
                          disabled={saving}
                          value={log?.weight || ''}
                          onChange={(e) =>
                            updateExerciseLog(
                              workout.id,
                              id,
                              'weight',
                              e.target.value
                            )
                          }
                          className="min-h-11 min-w-0 rounded bg-slate-900 p-2"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              <button
                disabled={saving}
                onClick={() => completeWorkout(workout)}
                className="mt-4 min-h-12 rounded bg-green-600 px-4 py-2 font-medium"
              >
                Complete Quest
              </button>
            </div>
          ))}
        </div>
      )}
      {selectedExercise && <ExerciseModal exercise={selectedExercise} onClose={() => setSelectedExercise(null)} />}
    </div>
  )
}

export default WorkoutLog
