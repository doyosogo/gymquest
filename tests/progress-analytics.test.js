import { describe, expect, it } from 'vitest'
import {
  chronologicalSessions, exercisePerformance, indexExercisePerformance, progressWindow,
  searchPersonalRecords, summariseProgress,
} from '../src/utils/progressAnalytics.js'
import { progressFixture } from './fixtures/progressState.js'

const now = new Date(2026, 11, 25, 12)
const day = (date, hour = 0, minute = 0) => new Date(2026, 11, date, hour, minute).toISOString()
const legacy = (id, completedAt, volumeKg) => ({ id, completedAt, source: 'legacy', routineName: id, volumeKg, entries: [] })
const lift = (id, identity, sets) => ({
  id, exercise: { name: 'Press', ...(identity === undefined ? {} : { exerciseId: identity }) },
  observation: { kind: 'individual-sets', sets: sets.map(([reps, kg]) => ({
    reps, load: kg === null ? { kind: 'unknown' } : { kind: 'external', kg },
  })) },
})
const recorded = (id, completedAt, entries) => ({ id, completedAt, entries, source: 'recorded', routineName: 'Upper' })

describe('progress analytics', () => {
  it('uses local calendar boundaries, excludes future sessions in recent periods, and counts distinct training dates', () => {
    const sessions = chronologicalSessions([
      legacy('today-second', day(25, 10), 200), legacy('future', day(25, 13), 100),
      legacy('start', day(19), 400), legacy('outside', day(18, 23, 59), 500),
      legacy('today-first', day(25, 6), 80),
    ])
    const recent = summariseProgress(sessions, progressWindow(7, now), now)
    expect(recent).toMatchObject({ workouts: 3, trainingDays: 2, volumeKg: 680, loggedSets: null })
    expect(recent.daily.map(point => point.volumeKg)).toEqual([400, 280])
    expect(recent.weeks.map(week => week.days)).toEqual([1, 1])
    expect(summariseProgress(sessions, progressWindow(0, now), now).workouts).toBe(5)
  })

  it('shows zero individually measured load while keeping unknown and missing data out of volume', () => {
    const sessions = chronologicalSessions([
      recorded('zero', day(24), [lift('one', 'local:press', [[8, 0]])]),
      recorded('unknown', day(23), [lift('two', 'local:press', [[8, null]])]),
      legacy('legacy', day(22), 500), legacy('limited', day(22, 2)),
      recorded('known', day(21), [lift('three', 'local:press', [[8, 62.5], [7, 60], [6, null]])]),
    ])
    const result = summariseProgress(sessions, progressWindow(30, now), now)
    expect(result).toMatchObject({
      volumeKg: 1420, volumeSessions: 3, loggedSets: 5, individualSessions: 3, incompleteVolumeSessions: 1,
    })
    expect(result.daily.map(({ volumeKg, missing }) => [volumeKg, missing]))
      .toEqual([[920, 0], [500, 1], [null, 1], [0, 0]])
    expect(result.weeks.some(week => week.days === 0)).toBe(true)
  })

  it('aggregates repeated stable identities per session without merging same-name or unresolved entries', () => {
    const one = recorded('one', day(22), [
      lift('a', 'local:press', [[8, 62.5], [7, 60]]), lift('b', 'local:press', [[10, 20]]),
      lift('c', 'provider:press', [[5, 45]]), lift('d', undefined, [[6, 20]]), lift('e', undefined, [[7, 16]]),
    ])
    const two = recorded('two', day(25), [lift('a', 'local:press', [[8, 65], [1, 0]]), lift('d', undefined, [[3, null]])])
    const options = indexExercisePerformance(chronologicalSessions([two, one]))
    expect(options).toHaveLength(5)
    expect(options.filter(item => !item.identity)).toHaveLength(3)
    const result = exercisePerformance(options.find(item => item.identity === 'local:press'), progressWindow(7, now))
    expect(result.sessions.map(item => [item.id, item.weightKg, item.volumeKg])).toEqual([['one', 62.5, 1120], ['two', 65, 520]])
    expect(result.maxWeightKg).toBe(65)
    expect(result.latest.id).toBe('two')
    expect(exercisePerformance(options.find(item => item.identity === 'provider:press'), progressWindow(7, now)).sessions)
      .toMatchObject([{ id: 'one', weightKg: 45, volumeKg: 225 }])
  })

  it('supports empty and single-session windows and keeps all-time records separate from period metrics', () => {
    const state = progressFixture(now)
    const sessions = chronologicalSessions(state.completedSessions)
    expect(summariseProgress([], progressWindow(7, now), now)).toMatchObject({ workouts: 0, weeks: [], volumeKg: null })
    expect(summariseProgress(sessions.slice(0, 1), progressWindow(0, now), now)).toMatchObject({ workouts: 1, trainingDays: 1 })
    const records = searchPersonalRecords(state.progression.personalRecords, '  bench   PRESS ')
    expect(records.map(record => [record.bestWeightKg, record.bestVolumeKg])).toEqual([[65, 1440], [55, 1320]])
    expect(searchPersonalRecords(state.progression.personalRecords, 'not a record')).toEqual([])
    const before = structuredClone(sessions)
    state.routines = []
    state.activeSession = { id: 'unfinished' }
    expect(chronologicalSessions(state.completedSessions)).toEqual(before)
    expect(summariseProgress(chronologicalSessions(state.completedSessions), progressWindow(7, now), now).workouts).toBe(5)
  })
})
