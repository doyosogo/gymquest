const timestamp = '2026-05-31T10:00:00.000Z'
const lift = { name: 'demo press', target: 'chest', equipment: 'dumbbell' }
const firstWorkout = {
  id: 1780221600000,
  workoutName: 'Demo Upper',
  exercisesCompleted: 1,
  totalExercises: 1,
  loggedExercises: [{ ...lift, sets: 3, reps: 8, weight: 60, volume: 1440 }],
  totalVolume: 1440,
  xpEarned: 60,
  date: timestamp,
}

export function legacyValues() {
  return {
    workouts: JSON.stringify([
      { id: 1780220000000, name: 'Demo Upper', exercises: [
        { ...lift, id: 'demo-a', instructions: ['Pause briefly.'] },
        { ...lift, id: 'demo-b' },
      ] },
      { id: 1780220000001, name: 'Demo Bodyweight', exercises: [{ name: 'demo squat', id: 'demo-c' }] },
    ]),
    completedWorkouts: JSON.stringify([
      firstWorkout,
      {
        ...firstWorkout, id: 1780221600001, workoutName: 'Demo Bodyweight',
        loggedExercises: [{ name: 'demo squat', sets: 2, reps: 8, weight: 0, volume: 0 }],
        totalVolume: 0,
      },
    ]),
    personalRecords: JSON.stringify({
      'demo press': { ...lift, bestWeight: 60, bestVolume: 1440, updatedAt: timestamp },
    }),
    xp: '220',
    streak: '7',
    lastWorkoutDate: 'Sun May 31 2026',
    'weeklyClaim-2026-W22': 'true',
  }
}

export function memoryStorage(start = {}) {
  const values = new Map(Object.entries(start))
  return {
    get length() { return values.size },
    key(index) { return [...values.keys()][index] ?? null },
    getItem(key) { return values.get(key) ?? null },
    setItem(key, value) { values.set(key, String(value)) },
  }
}
