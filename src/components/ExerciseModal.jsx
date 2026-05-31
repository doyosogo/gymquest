const API_KEY = import.meta.env.VITE_RAPIDAPI_KEY

function ExerciseModal({ exercise, onClose }) {
  if (!exercise) return null

  const imageUrl = `https://exercisedb.p.rapidapi.com/image?exerciseId=${exercise.id}&resolution=360&rapidapi-key=${API_KEY}`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold capitalize">{exercise.name}</h2>
            <p className="mt-1 capitalize text-slate-400">
              {exercise.target} • {exercise.equipment}
            </p>
          </div>

          <button onClick={onClose} className="rounded bg-slate-800 px-3 py-1 text-sm">
            Close
          </button>
        </div>

        <img
          src={imageUrl}
          alt={exercise.name}
          className="mx-auto mb-5 max-h-80 rounded-xl bg-white"
        />

        <div className="grid gap-3 text-sm">
          <p><span className="font-semibold">Target muscle:</span> <span className="capitalize">{exercise.target}</span></p>
          <p><span className="font-semibold">Body part:</span> <span className="capitalize">{exercise.bodyPart}</span></p>
          <p><span className="font-semibold">Equipment:</span> <span className="capitalize">{exercise.equipment}</span></p>
          <p><span className="font-semibold">Secondary muscles:</span> <span className="capitalize">{exercise.secondaryMuscles?.join(', ')}</span></p>
        </div>

        {exercise.instructions?.length > 0 && (
          <div className="mt-5">
            <h3 className="mb-2 text-lg font-bold">Instructions</h3>
            <ol className="list-decimal space-y-2 pl-5 text-slate-300">
              {exercise.instructions.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  )
}

export default ExerciseModal