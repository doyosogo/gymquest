import { usePersistence } from '../persistence/appContext.js'

function PersonalRecords() {
  const { view } = usePersistence()
  const records = [...view.state.progression.personalRecords].sort((a, b) => b.bestWeightKg - a.bestWeightKg)

  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">Personal Records</h1>

      {records.length === 0 ? (
        <p className="text-slate-400">
          No records yet. Complete a workout to unlock your first PR.
        </p>
      ) : (
        <div className="grid gap-4">
          {records.map((record) => (
            <div
              key={record.id}
              className="rounded-xl border border-yellow-500/30 bg-yellow-900/20 p-5"
            >
              <h2 className="text-xl font-bold capitalize">
                🏆 {record.exercise.name}
              </h2>

              <p className="mt-1 text-slate-400 capitalize">
                {record.exercise.target} • {record.exercise.equipment}
              </p>

              {record.legacyNameKey !== undefined && <p className="mt-1 text-sm text-slate-400">Legacy record · exercise identity unconfirmed</p>}

              <div className="mt-4 grid gap-2 md:grid-cols-2">
                <p>
                  <span className="font-semibold">Best Weight (recorded):</span>{' '}
                  {record.bestWeightKg} kg
                </p>

                <p>
                  <span className="font-semibold">Best Volume:</span>{' '}
                  {record.bestVolumeKg}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default PersonalRecords