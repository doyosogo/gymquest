import assert from 'node:assert/strict'
import { prepareCompletion } from '../../src/persistence/completion.js'
import { validateState } from '../../src/persistence/model.js'
import { dashboardFixture } from './dashboardState.js'

export function progressFixture(now = new Date()) {
  let state = dashboardFixture({ now })
  const upper = state.routines.find(routine => routine.id === 'upper')
  function daysAgo(offset) {
    const date = new Date(now)
    date.setDate(date.getDate() - offset)
    return date.toISOString()
  }

  for (const [index, [days, sets]] of [
    [12, [[8, 55], [7, 55]]], [3, [[8, 62.5], [7, 60]]], [0, [[6, 65], [8, 60]]],
  ].entries()) {
    const id = `progress-session-${index}`
    const makeEntry = (entry, values) => ({
      id: entry.id, exercise: entry.exercise,
      observation: { kind: 'individual-sets', sets: values.map(([reps, weight], setIndex) => ({
        id: `${id}:${entry.id}:${setIndex}`, reps, load: { kind: 'external', kg: weight },
      })) },
    })
    const result = prepareCompletion(state, {
      id, routineId: upper.id, routineName: upper.name, totalExercises: upper.entries.length,
      completedAt: daysAgo(days), entries: [makeEntry(upper.entries[0], sets),
        makeEntry(upper.entries[1], [[10, 42.5 + index * 2.5]])],
    })
    assert.ok(result.ok)
    state = result.state
  }
  state.completedSessions.push(
    { id: 'legacy:progress:press', source: 'legacy', routineName: 'Upper Body A · Imported', completedAt: daysAgo(45),
      volumeKg: 1320, entries: [{ id: 'legacy:entry:press', exercise: { name: 'Barbell bench press', equipment: 'barbell' },
        observation: { kind: 'legacy-aggregate', setCount: 3, reps: 8, weightKg: 55 } }] },
    { id: 'legacy:progress:limited', source: 'legacy', routineName: 'Lower Body A · Imported', completedAt: daysAgo(2), entries: [] },
  )
  state.progression.personalRecords.push({
    id: 'legacy:pr:progress', legacyNameKey: 'barbell bench press', exercise: { name: 'Barbell bench press' },
    bestWeightKg: 55, bestVolumeKg: 1320,
  })
  assert.ok(validateState(state).ok)
  return state
}
