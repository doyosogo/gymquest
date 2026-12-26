import { isAmount, isId, isPositiveCount, observationMetrics, prescriptionIsValid, sessionIsValid } from './model.js'
import { prepareCompletion } from './completion.js'
import { changeRest, DEFAULT_REST, startRest } from './restTimer.js'
import { trainingStreakAfterCompletion } from '../utils/questUtils.js'

const fail = code => ({ ok: false, code })
const unsupportedMovements = new Set(['loaded carry', 'locomotion', 'grip hold', 'isometric squat', 'isometric shoulder flexion'])
const timedExercises = new Set(['plank', 'side-plank', 'hollow-body-hold', 'copenhagen-plank', 'jump-rope', 'battle-rope-waves', 'stability-ball-stir-the-pot'])

export function supportsSetLogging(entry) {
  const catalog = entry.catalog
  return catalog?.equipment !== 'cardio machine' && !unsupportedMovements.has(catalog?.movement) &&
    !timedExercises.has((entry.exercise.exerciseId ?? '').replace(/^local:/, ''))
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export function workoutProgress(session) {
  return session.entries.reduce((progress, entry) => {
    const count = entry.observation.sets.length
    const target = (entry.targets ?? entry.prescription)?.setCount
    progress.sets += count
    progress.volumeKg += observationMetrics(entry.observation).volumeKg
    progress.exercises += Number(count > 0)
    progress.unfinished += Number(count < (target ?? 1))
    return progress
  }, { sets: 0, volumeKg: 0, exercises: 0, unfinished: 0 })
}

export function prepareActiveWorkout(state, input, today) {
  const { action, id } = input
  const active = state.activeSession
  if (!isId(id) || id.startsWith('legacy:')) return fail('invalid-completion')
  if (state.completedSessions.some(session => session.id === id)) return fail('already-completed')
  const timestamp = today.toISOString()

  if (action === 'start') {
    if (active) return fail('workout-already-active')
    const routine = state.routines.find(item => item.id === input.routineId)
    if (!routine?.entries.length) return fail('workout-routine-required')
    const entries = structuredClone(routine.entries).map(entry => ({
      ...entry, observation: { kind: 'individual-sets', sets: [] },
    }))
    return update(state, {
      id, source: 'recorded', routineId: routine.id, routineName: routine.name,
      startedAt: timestamp, updatedAt: timestamp, currentEntryId: entries[0].id, entries,
    })
  }

  if (active?.id !== id) return fail('workout-unavailable')
  const updatedAt = timestamp < active.updatedAt ? active.updatedAt : timestamp
  if (action === 'discard') return { ok: true, state: { ...state, activeSession: null } }
  if (action === 'complete') {
    const entries = active.entries.filter(entry => entry.observation.sets.length)
      .map(({ id, exercise, catalog, observation }) => ({
        id, exercise, observation, ...(catalog === undefined ? {} : { catalog }),
      }))
    if (!entries.length) return fail('empty-workout')
    const result = prepareCompletion(state, { id, entries, totalExercises: active.entries.length, completedAt: updatedAt })
    if (!result.ok) return result
    return {
      ...result, unfinishedExercises: workoutProgress(active).unfinished,
      state: { ...result.state, progression: trainingStreakAfterCompletion(result.state, today) },
    }
  }

  const rest = active.rest ?? DEFAULT_REST
  if (action === 'rest') {
    if (!same(input.base, rest)) return fail('workout-rest-conflict')
    const next = changeRest(rest, input, today.getTime())
    if (!next) return fail('invalid-workout-rest')
    return update(state, { ...active, updatedAt, rest: next })
  }

  const entry = active.entries.find(item => item.id === input.entryId)
  if (!entry) return fail('workout-entry-missing')
  if (action === 'select') return update(state, { ...active, currentEntryId: entry.id, updatedAt })

  let changed
  let nextSession = active
  if (action === 'targets') {
    if (!same(input.base, entry.targets ?? entry.prescription ?? {})) return fail('workout-edit-conflict')
    if (!prescriptionIsValid(input.targets)) return fail('invalid-workout-targets')
    changed = { ...entry, targets: { ...input.targets } }
  } else if (action === 'log' || action === 'remove') {
    if (action === 'log' && !supportsSetLogging(entry)) return fail('invalid-workout-set')
    const { setId } = input
    if (!isId(setId)) return fail('invalid-workout-set')
    const sets = entry.observation.sets
    const existing = sets.find(set => set.id === setId)
    if (!same(input.base, existing)) return fail('workout-edit-conflict')
    if (action === 'remove' && !existing) return fail('workout-edit-conflict')
    if (action === 'log' && (!isPositiveCount(input.reps) || !isAmount(input.weightKg))) {
      return fail('invalid-workout-set')
    }
    const next = action === 'remove'
      ? sets.filter(set => set.id !== setId)
      : writeSet(sets, existing, { id: setId, reps: input.reps, load: { kind: 'external', kg: input.weightKg }, loggedAt: updatedAt })
    changed = { ...entry, observation: { kind: 'individual-sets', sets: next } }
    if (action === 'log' && !existing && rest.autoStart) {
      nextSession = { ...active, rest: startRest(rest, today.getTime()) }
    }
  } else return fail('invalid-workout-set')

  return update(state, { ...nextSession, updatedAt, entries: active.entries.map(item => item.id === changed.id ? changed : item) })
}

function writeSet(sets, existing, set) {
  return existing ? sets.map(item => item.id === set.id ? set : item) : [...sets, set]
}

function update(state, session) {
  if (!sessionIsValid(session, true)) return fail('invalid-workout-set')
  if (!isAmount(workoutProgress(session).volumeKg)) return fail('invalid-workout-set')
  return { ok: true, state: { ...state, activeSession: session } }
}
