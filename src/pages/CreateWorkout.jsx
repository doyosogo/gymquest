import { useRef, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import Button from '../components/ui/Button.jsx'
import Field from '../components/ui/Field.jsx'
import Feedback from '../components/ui/Feedback.jsx'
import Surface from '../components/ui/Surface.jsx'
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
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="gq-title">Create Workout</h1>
      <Surface header={<h2 className="gq-heading">Routine details</h2>}>
        <Field label="Workout name" type="text" placeholder="Workout name (e.g. Chest + Arms Day)"
          disabled={saving} value={workoutName} onChange={event => setWorkoutName(event.target.value)} />
      </Surface>

      <section className="space-y-3" aria-labelledby="exercise-search-title">
        <h2 id="exercise-search-title" className="gq-heading">Find exercises</h2>
        <form className="flex items-end gap-2" onSubmit={handleSearch}>
          <Field className="flex-1" label="Search exercises" type="search" placeholder="Search exercise (e.g. bench press)"
            value={searchTerm} onChange={event => setSearchTerm(event.target.value)} />
          <Button type="submit" variant="secondary" className="shrink-0" icon={Search}>Search</Button>
        </form>
        {submittedQuery !== null && !searchResults.length && (
          <Feedback tone="empty">{submittedQuery ? 'No exercises found. Try a shorter name or another exercise.' : 'Enter an exercise name to search the starter catalog.'}</Feedback>
        )}
        {searchResults.length > 0 && (
          <ul className="grid gap-2">
            {searchResults.map(exercise => (
              <Surface as="li" key={exercise.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="gq-card-title">{exercise.name}</h3>
                  <p className="gq-meta capitalize">{exercise.target} · {exercise.equipment}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" onClick={() => setSelectedExercise(exercise)}>More Info</Button>
                  <Button variant="secondary" icon={Plus} disabled={saving} onClick={() => addExercise(exercise)}>Add</Button>
                </div>
              </Surface>
            ))}
          </ul>
        )}
      </section>

      <Surface header={<h2 className="gq-heading">Selected Exercises</h2>}
        footer={<Button onClick={saveWorkout} busy={saving} busyLabel="Saving…">Save Workout</Button>}>
        {exercises.length ? (
          <ol className="list-decimal space-y-2 pl-5">
            {exercises.map((exercise, index) => <li key={index}>{exercise.name}</li>)}
          </ol>
        ) : <p className="gq-secondary">Add exercises to build your routine.</p>}
        {feedback && <Feedback className="mt-3" tone={feedback.ok ? 'success' : 'error'}>{feedback.text}</Feedback>}
      </Surface>
      {selectedExercise && <ExerciseModal exercise={selectedExercise} onClose={() => setSelectedExercise(null)} />}
    </div>
  )
}

export default CreateWorkout
