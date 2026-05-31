import { useState } from 'react'
import { searchExercises } from '../utils/exerciseApi'
import ExerciseModal from '../components/ExerciseModal'

function CreateWorkout() {
  const [workoutName, setWorkoutName] = useState('')
  const [exercises, setExercises] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedExercise, setSelectedExercise] = useState(null)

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

  function saveWorkout() {
    if (!workoutName || exercises.length === 0) return

    const newWorkout = {
      id: Date.now(),
      name: workoutName,
      exercises,
    }

    const existing = JSON.parse(localStorage.getItem('workouts')) || []
    localStorage.setItem('workouts', JSON.stringify([...existing, newWorkout]))

    setWorkoutName('')
    setExercises([])
    alert('Workout saved ✅')
  }

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Create Workout</h1>

      <input
        type="text"
        placeholder="Workout name (e.g. Chest + Arms Day)"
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
        onClick={saveWorkout}
        className="rounded bg-green-600 px-6 py-2 font-medium"
      >
        Save Workout
      </button>

      <ExerciseModal
        exercise={selectedExercise}
        onClose={() => setSelectedExercise(null)}
      />
    </div>
  )
}

export default CreateWorkout