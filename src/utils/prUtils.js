export function updatePersonalRecords(loggedExercises) {
  const existingPRs =
    JSON.parse(localStorage.getItem('personalRecords')) || {}

  const newRecords = []

  loggedExercises.forEach((exercise) => {
    const currentRecord = existingPRs[exercise.name]

    const newBestWeight =
      !currentRecord || exercise.weight > currentRecord.bestWeight

    const newBestVolume =
      !currentRecord || exercise.volume > currentRecord.bestVolume

    if (newBestWeight || newBestVolume) {
      existingPRs[exercise.name] = {
        name: exercise.name,
        target: exercise.target,
        equipment: exercise.equipment,
        bestWeight: Math.max(
          exercise.weight,
          currentRecord?.bestWeight || 0
        ),
        bestVolume: Math.max(
          exercise.volume,
          currentRecord?.bestVolume || 0
        ),
        updatedAt: new Date().toISOString(),
      }

      newRecords.push(existingPRs[exercise.name])
    }
  })

  localStorage.setItem('personalRecords', JSON.stringify(existingPRs))

  return newRecords
}