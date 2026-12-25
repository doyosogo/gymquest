import { describe, expect, it } from 'vitest'
import { prepareCompletion } from '../src/persistence/completion.js'
import { emptyState } from '../src/persistence/model.js'
import { filterWorkoutHistory, findWorkout, workoutPath, workoutStats } from '../src/utils/workoutHistory.js'

const timestamp = new Date(2026, 11, 25, 12).toISOString()
const entry = (id, exerciseId, sets) => ({
  id, exercise: { name: 'Barbell bench press', exerciseId },
  observation: { kind: 'individual-sets', sets: sets.map(([reps, kg], index) => ({
    id: `${id}:set:${index}`, reps, load: { kind: 'external', kg },
  })) },
})
const complete = (state, id, entries, totalExercises = entries.length) =>
  prepareCompletion(state, { id, routineName: 'Upper Body A', completedAt: timestamp, totalExercises, entries })

describe('workout review statistics', () => {
  it('counts actual sets, repeated exercise instances and zero load in a partial workout', () => {
    const result = complete(emptyState(), 'session:one', [
      entry('entry:one', 'local:bench', [[8, 62.5], [7, 60]]),
      entry('entry:two', 'local:bench', [[10, 0]]),
    ], 3)
    expect(result.ok).toBe(true)
    expect(workoutStats(result.session)).toEqual({ exercises: 2, sets: 3, volumeKg: 920, xp: 20 })
    expect(result.session.totalExercises).toBe(3)
    expect(result.state.completedSessions[0].entries[1].observation.sets[0].load.kg).toBe(0)
  })

  it('retains aggregate totals and distinguishes missing historical metadata from zero', () => {
    const legacy = { source: 'legacy', entries: [{ observation: { kind: 'legacy-aggregate', setCount: 3, reps: 8, weightKg: 60 } }], volumeKg: 1440 }
    expect(workoutStats(legacy)).toEqual({ exercises: 1, sets: null, volumeKg: 1440, xp: null })
    expect(workoutStats({ source: 'legacy', entries: [] })).toEqual({ exercises: null, sets: null, volumeKg: null, xp: null })
    expect(workoutStats({ source: 'legacy', entries: [], exercisesCompleted: 0, volumeKg: 0, xpEarned: 0 }))
      .toEqual({ exercises: 0, sets: null, volumeKg: 0, xp: 0 })
  })

  it('returns only strict record improvements and keeps event highlights outside saved sessions', () => {
    const first = complete(emptyState(), 'session:one', [entry('entry:one', 'local:bench', [[8, 62.5]])])
    expect(first.recordHighlights).toEqual([{ id: 'pr:local:bench', name: 'Barbell bench press', weightKg: 62.5, volumeKg: 500 }])
    const second = complete(first.state, 'session:two', [
      entry('entry:two', 'local:bench', [[10, 62.5]]),
      entry('entry:three', 'local:bench', [[8, 62.5]]),
    ])
    expect(second.recordHighlights).toEqual([{ id: 'pr:local:bench', name: 'Barbell bench press', volumeKg: 625 }])
    expect(second.state.completedSessions[1]).not.toHaveProperty('recordHighlights')
    const tie = complete(second.state, 'session:three', [entry('entry:four', 'local:bench', [[10, 62.5]])])
    expect(tie.recordHighlights).toEqual([])
    expect(complete(tie.state, 'session:three', []).code).toBe('already-completed')
  })
})

describe('training history selection', () => {
  const now = new Date(2026, 11, 25, 12)
  const session = (id, name, date) => ({ id, routineName: name, completedAt: date.toISOString() })
  const sessions = [
    session('lower', 'Lower Body A', new Date(2026, 11, 24)),
    session('upper-before', 'Upper Body A', new Date(2026, 11, 18, 23, 59, 59, 999)),
    session('upper-future', 'Upper Body A', new Date(2026, 11, 25, 13)),
    session('upper-boundary', 'Upper Body A', new Date(2026, 11, 19)),
    session('upper-now', 'Upper Body A', now),
  ]

  it('orders by completion time and combines normalised name search with local inclusive boundaries', () => {
    const ids = options => filterWorkoutHistory(sessions, { now, ...options }).map(item => item.id)
    expect(ids({})).toEqual(['upper-future', 'upper-now', 'lower', 'upper-boundary', 'upper-before'])
    expect(ids({ period: 'week', query: '  UPPER   body  ' })).toEqual(['upper-now', 'upper-boundary'])
    expect(ids({ period: 'month', query: 'upper' })).toEqual(['upper-now', 'upper-boundary', 'upper-before'])
    expect(ids({ period: 'week', query: 'other' })).toEqual([])
    expect(sessions[0].id).toBe('lower')
  })

  it('looks up stable session IDs without routine metadata and handles unknown sessions', () => {
    expect(findWorkout(sessions, 'lower')).toBe(sessions[0])
    expect(findWorkout(sessions, 'missing')).toBeNull()
    expect(workoutPath('legacy:workout:1', true)).toBe('/history/legacy%3Aworkout%3A1/complete')
  })
})
