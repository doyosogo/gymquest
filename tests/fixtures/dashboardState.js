import assert from 'node:assert/strict'
import { exercises } from '../../src/data/exercises.js'
import { prepareAggregateWorkout, prepareRoutine } from '../../src/persistence/appOperations.js'
import { emptyState, validateState } from '../../src/persistence/model.js'

export function dashboardFixture({ eligible = false, now = new Date() } = {}) {
  let state = emptyState()
  for (const [id, name, slugs] of [
    ['lower', 'Lower Body A', ['barbell-squat', 'romanian-deadlift', 'standing-calf-raise']],
    ['upper', 'Upper Body A', ['barbell-bench-press', 'seated-cable-row', 'dumbbell-shoulder-press']],
  ]) {
    const result = prepareRoutine(state, id, name, slugs.map(slug => exercises.find(item => item.id === `local:${slug}`)))
    assert.ok(result.ok)
    state = result.state
  }

  const sessions = [
    ['upper', [50, 40, 17.5], 19],
    ['lower', [70, 50, 0], 16],
    ['upper', [55, 42.5, 20], 12],
    ['lower', [75, 55, 0], 9],
    ['lower', [80, 60, 0], 0],
    ['upper', [60, 45, 20], 0],
    ...(eligible ? [['lower', [82.5, 60, 0], 0]] : []),
  ]
  for (const [index, [routineId, weights, daysAgo]] of sessions.entries()) {
    const routine = state.routines.find(item => item.id === routineId)
    const date = new Date(now)
    date.setDate(date.getDate() - daysAgo)
    const logs = Object.fromEntries(routine.entries.map((entry, position) => [
      entry.id, { sets: '3', reps: position === 0 ? '8' : '10', weight: String(weights[position]) },
    ]))
    const result = prepareAggregateWorkout(state, { id: `sample-session-${index}`, routineId, logs }, date)
    assert.ok(result.ok)
    state = result.state
  }
  assert.ok(validateState(state).ok)
  return state
}
