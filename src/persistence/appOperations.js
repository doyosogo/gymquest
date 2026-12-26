import { isCount, isId, isObject, isText, routineIsValid } from './model.js'
import { snapshotExercise } from './migration.js'
import { prepareCompletion } from './completion.js'
import { trainingStreakAfterCompletion } from '../utils/questUtils.js'

export function prepareRoutine(state, id, name, exercises) {
  if (state.routines.some(routine => routine.id === id)) return { ok: false, code: 'already-saved' }
  if (!isId(id) || !isText(name) || !Array.isArray(exercises) || !exercises.length ||
      !Array.from(exercises).every(exercise => isObject(exercise) && isText(exercise.name))) {
    return { ok: false, code: 'invalid-routine' }
  }
  return prepareRoutineChange(state, {
    id, name, entries: exercises.map((exercise, index) => routineEntry(exercise, `${id}:entry:${index}`)),
  })
}

export function routineEntry(exercise, id) {
  const local = typeof exercise.id === 'string' && /^local:[a-z0-9-]+$/.test(exercise.id)
  const snapshot = snapshotExercise(exercise, !local)
  if (local) snapshot.exerciseId = exercise.id
  return { id, exercise: snapshot, catalog: exercise }
}

export function sameRoutine(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

export function moveRoutineEntry(entries, index, offset) {
  const target = index + offset
  if (![-1, 1].includes(offset) || !isCount(index) || index >= entries.length ||
      target < 0 || target >= entries.length) return entries
  const next = [...entries]
  next[index] = entries[target]
  next[target] = entries[index]
  return next
}

export function prepareRoutineChange(state, { id, base, name, entries, action = 'save' }) {
  const current = state.routines.find(routine => routine.id === (base?.id ?? id))
  if (base && !sameRoutine(base, current)) return { ok: false, code: 'routine-changed' }
  if (action !== 'save' && !base) return { ok: false, code: 'invalid-routine' }
  if (action === 'delete') {
    return { ok: true, state: { ...state, routines: state.routines.filter(routine => routine.id !== base.id) } }
  }
  if (action === 'duplicate') {
    if (state.routines.some(routine => routine.id === id)) return { ok: false, code: 'already-saved' }
    const copy = { id, name: `${current.name} (copy)`, entries: current.entries.map((entry, index) =>
      ({ ...entry, id: `${id}:entry:${index}` })) }
    if (!routineIsValid(copy)) return { ok: false, code: 'invalid-routine' }
    return { ok: true, state: { ...state, routines: [...state.routines, structuredClone(copy)] } }
  }
  if (action !== 'save' || (base && base.id !== id)) return { ok: false, code: 'invalid-routine' }
  if (!base && current) return { ok: false, code: 'already-saved' }
  const routine = { ...current, id, name: typeof name === 'string' ? name.trim() : name, entries }
  if (!routineIsValid(routine) || !entries.length) return { ok: false, code: 'invalid-routine' }
  const saved = structuredClone(routine)
  const routines = base ? state.routines.map(item => item.id === id ? saved : item) : [...state.routines, saved]
  return { ok: true, state: { ...state, routines } }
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
    state: { ...prepared.state, progression: trainingStreakAfterCompletion(prepared.state, today) },
  }
}
