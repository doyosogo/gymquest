import { useRef, useState } from 'react'
import { searchExercises } from '../data/exercises.js'
import { usePersistence, persistenceMessage } from '../persistence/appContext.js'
import { createEntityId } from '../persistence/completion.js'
import ExerciseModal from '../components/ExerciseModal'

function CreateWorkout() {
  const [workoutName, setWorkoutName] = useState('')
  const [exercises, setExercises] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [submittedQuery, setSubmittedQuery] = useState(null)
  const [selectedExercise, setSelectedExercise] = useState(null)

  const { view, store } = usePersistence()
  const attempt = useRef(null)
  const pending = useRef(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)

  function handleSearch(event) {
    event.preventDefault()
    setSubmittedQuery(searchTerm.trim())
    setSearchResults(searchExercises(searchTerm))
  }

  function addExercise(exercise) {
    setExercises([...exercises, exercise])
    setSearchResults([])
    setSearchTerm('')
    setSubmittedQuery(null)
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

      <form className="mb-4 flex gap-2" onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Search exercise (e.g. bench press)"
          aria-label="Search exercises"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 rounded bg-slate-800 p-2"
        />

        <button
          type="submit"
          className="rounded bg-blue-600 px-4 font-medium"
        >
          Search
        </button>
      </form>
      {submittedQuery !== null && !searchResults.length && (
        <p role="status" className="mb-4 text-slate-300">
          {submittedQuery ? 'No exercises found. Try a shorter name or another exercise.' : 'Enter an exercise name to search the starter catalog.'}
        </p>
      )}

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

      {selectedExercise && <ExerciseModal exercise={selectedExercise} onClose={() => setSelectedExercise(null)} />}
    </div>
  )
}

export default CreateWorkout