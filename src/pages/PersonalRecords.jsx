import { useEffect, useState } from 'react'

function PersonalRecords() {
  const [records, setRecords] = useState([])

  useEffect(() => {
    const saved =
      JSON.parse(localStorage.getItem('personalRecords')) || {}

    const recordsArray = Object.values(saved)

    // sort by strongest lifts first
    recordsArray.sort((a, b) => b.bestWeight - a.bestWeight)

    setRecords(recordsArray)
  }, [])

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
              key={record.name}
              className="rounded-xl border border-yellow-500/30 bg-yellow-900/20 p-5"
            >
              <h2 className="text-xl font-bold capitalize">
                🏆 {record.name}
              </h2>

              <p className="mt-1 text-slate-400 capitalize">
                {record.target} • {record.equipment}
              </p>

              <div className="mt-4 grid gap-2 md:grid-cols-2">
                <p>
                  <span className="font-semibold">Best Weight:</span>{' '}
                  {record.bestWeight} kg
                </p>

                <p>
                  <span className="font-semibold">Best Volume:</span>{' '}
                  {record.bestVolume}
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