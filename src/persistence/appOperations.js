import { isCount, isId, isObject, isText, routineIsValid } from './model.js'
import { snapshotExercise } from './migration.js'
import { prepareCompletion } from './completion.js'
import { legacyStreak } from '../utils/questUtils.js'

export function prepareRoutine(state, id, name, exercises) {
  if (state.routines.some(routine => routine.id === id)) return { ok: false, code: 'already-saved' }
  if (!isId(id) || !isText(name) || !Array.isArray(exercises) || !exercises.length ||
      !Array.from(exercises).every(exercise => isObject(exercise) && isText(exercise.name))) {
    return { ok: false, code: 'invalid-routine' }
  }
  const routine = {
    id, name: name.trim(),
    entries: exercises.map((exercise, index) => {
      const local = typeof exercise.id === 'string' && /^local:[a-z0-9-]+$/.test(exercise.id)
      const snapshot = snapshotExercise(exercise, !local)
      if (local) snapshot.exerciseId = exercise.id
      return { id: `${id}:entry:${index}`, exercise: snapshot, catalog: exercise }
    }),
  }
  if (!routineIsValid(routine)) return { ok: false, code: 'invalid-routine' }
  return { ok: true, state: { ...state, routines: [...state.routines, routine] } }
}

export function prepareAggregateWorkout(state, { id, routineId, logs }, today) {
  if (state.completedSessions.some(session => session.id === id)) return { ok: false, code: 'already-completed' }
  const routine = state.routines.find(item => item.id === routineId)
  if (!routine || !isObject(logs)) return { ok: false, code: 'invalid-completion' }

  const entries = []
  for (const entry of routine.entries) {
    const log = logs[entry.id]
    if (!log) continue
    const values = [log.sets, log.reps, log.weight]
    if (values.every(value => value === '' || value === undefined)) continue
    if (!values.every(isText)) return { ok: false, code: 'invalid-log' }
    const [setCount, reps, weightKg] = values.map(Number)
    if (!isCount(setCount) || !setCount || !isCount(reps) || !reps ||
        !Number.isFinite(weightKg) || weightKg < 0) return { ok: false, code: 'invalid-log' }
    entries.push({
      id: entry.id, exercise: entry.exercise,
      observation: { kind: 'aggregate', setCount, reps, weightKg },
    })
  }
  if (!entries.length) return { ok: false, code: 'empty-log' }

  const prepared = prepareCompletion(state, {
    id, source: 'logged-aggregate', routineId, routineName: routine.name,
    entries, totalExercises: routine.entries.length, completedAt: today.toISOString(),
  })
  if (!prepared.ok) return prepared
  return {
    ...prepared,
    state: { ...prepared.state, progression: legacyStreak(prepared.state.progression, today) },
  }
}
