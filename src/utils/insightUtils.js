export function getProgressInsights() {
  const completedWorkouts =
    JSON.parse(localStorage.getItem('completedWorkouts')) || []

  const personalRecords =
    JSON.parse(localStorage.getItem('personalRecords')) || {}

  if (completedWorkouts.length === 0) {
    return {
      hasData: false,
      message: 'Complete your first workout to unlock progression insights.',
    }
  }

  const totalVolume = completedWorkouts.reduce(
    (sum, workout) => sum + (workout.totalVolume || 0),
    0
  )

  const averageVolume = Math.round(totalVolume / completedWorkouts.length)

  const latestWorkout = completedWorkouts[completedWorkouts.length - 1]

  const recordsArray = Object.values(personalRecords)

  const strongestLift =
    recordsArray.length > 0
      ? recordsArray.sort((a, b) => b.bestWeight - a.bestWeight)[0]
      : null

  const previousWorkout =
    completedWorkouts.length > 1
      ? completedWorkouts[completedWorkouts.length - 2]
      : null

  let improvementMessage = 'Keep logging workouts to compare your progress.'

  if (previousWorkout) {
    const difference =
      (latestWorkout.totalVolume || 0) - (previousWorkout.totalVolume || 0)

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