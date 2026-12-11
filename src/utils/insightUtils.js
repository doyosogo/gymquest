export function getProgressInsights(state) {
  const completedWorkouts = state.completedSessions
  const personalRecords = state.progression.personalRecords

  if (completedWorkouts.length === 0) {
    return {
      hasData: false,
      message: 'Complete your first workout to unlock progression insights.',
    }
  }

  const totalVolume = completedWorkouts.reduce(
    (sum, workout) => sum + (workout.volumeKg ?? 0),
    0
  )

  const averageVolume = Math.round(totalVolume / completedWorkouts.length)

  const latestWorkout = completedWorkouts[completedWorkouts.length - 1]

  const recordsArray = [...personalRecords]

  const strongestLift =
    recordsArray.length > 0
      ? recordsArray.sort((a, b) => b.bestWeightKg - a.bestWeightKg)[0]
      : null

  const previousWorkout =
    completedWorkouts.length > 1
      ? completedWorkouts[completedWorkouts.length - 2]
      : null

  let improvementMessage = 'Keep logging workouts to compare your progress.'

  if (previousWorkout) {
    const difference =
      (latestWorkout.volumeKg ?? 0) - (previousWorkout.volumeKg ?? 0)

    if (difference > 0) {
      improvementMessage = `Your latest workout volume increased by ${difference} kg compared to your previous quest.`
    } else if (difference < 0) {
      improvementMessage = `Your latest workout volume was ${Math.abs(
        difference
      )} kg lower than your previous quest.`
    } else {
      improvementMessage =
        'Your latest workout volume matched your previous quest.'
    }
  }

  return {
    hasData: true,
    totalVolume,
    averageVolume,
    latestWorkout,
    strongestLift,
    improvementMessage,
  }
}