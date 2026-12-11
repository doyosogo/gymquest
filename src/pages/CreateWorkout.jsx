import { useRef, useState } from 'react'
import { searchExercises } from '../utils/exerciseApi'
import { usePersistence, persistenceMessage } from '../persistence/appContext.js'
import { createEntityId } from '../persistence/completion.js'
import ExerciseModal from '../components/ExerciseModal'

function CreateWorkout() {
  const [workoutName, setWorkoutName] = useState('')
  const [exercises, setExercises] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedExercise, setSelectedExercise] = useState(null)

  const { view, store } = usePersistence()
  const attempt = useRef(null)
  const pending = useRef(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)

  async function handleSearch() {
    if (!searchTerm) return

    try {
      setLoading(true)
      const results = await searchExercises(searchTerm)
      setSearchResults(results.slice(0, 8))
    } catch (error) {
      alert('Could not fetch exercises. Check your API key later.')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  function addExercise(exercise) {
    setExercises([...exercises, exercise])
    setSearchResults([])
    setSearchTerm('')
  }

  async function saveWorkout() {
    if (pending.current) return
    pending.current = true
    setSaving(true)
    attempt.current ??= createEntityId()
    const result = await store.saveRoutine(view.revision, { id: attempt.current, name: workoutName, exercises })
    setFeedback(result.ok ? { ok: true, text: 'Workout saved.' } : { ok: false, text: persistenceMessage(result.code) })
    if (result.ok || result.code === 'already-saved') {
      attempt.current = null
      setWorkoutName('')
      setExercises([])
    }
    pending.current = false
    setSaving(false)
  }

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Create Workout</h1>

      <input
        type="text"
        placeholder="Workout name (e.g. Chest + Arms Day)"
        disabled={saving}
        value={workoutName}
        onChange={(e) => setWorkoutName(e.target.value)}
        className="mb-4 w-full rounded bg-slate-800 p-2"
      />

      <div className="mb-4 flex gap-2">
        <input
          type="text"
          placeholder="Search exercise (e.g. bench press)"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 rounded bg-slate-800 p-2"
        />

        <button
          onClick={handleSearch}
          className="rounded bg-blue-600 px-4 font-medium"
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </div>

      {searchResults.length > 0 && (
        <div className="mb-6 grid gap-3">
          {searchResults.map((exercise) => (
            <div
              key={exercise.id}
              className="flex items-center justify-between rounded-lg bg-slate-900 p-3"
            >
              <div>
                <h3 className="font-semibold capitalize">{exercise.name}</h3>
                <p className="text-sm capitalize text-slate-400">
                  {exercise.target} • {exercise.equipment}
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedExercise(exercise)}
                  className="rounded bg-slate-700 px-3 py-1 text-sm"
                >
                  More Info
                </button>

                <button
                  disabled={saving}
                  onClick={() => addExercise(exercise)}
                  className="rounded bg-green-600 px-3 py-1 text-sm"
                >
                  Add
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 className="mb-3 text-xl font-bold">Selected Exercises</h2>

      <ul className="mb-4 space-y-2">
        {exercises.map((exercise, index) => (
          <li key={index} className="rounded bg-slate-800 p-2 capitalize">
            {exercise.name}
          </li>
        ))}
      </ul>

      <button
        disabled={saving}
        onClick={saveWorkout}
        className="rounded bg-green-600 px-6 py-2 font-medium"
      >
        {saving ? 'Saving…' : 'Save Workout'}
      </button>

      {feedback && <p className="mt-3" role={feedback.ok ? 'status' : 'alert'}>{feedback.text}</p>}

      <ExerciseModal
        exercise={selectedExercise}
        onClose={() => setSelectedExercise(null)}
      />
    </div>
  )
}

export default CreateWorkout