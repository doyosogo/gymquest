import { describe, expect, it, vi } from 'vitest'
import { createAppStore } from '../src/persistence/appStore.js'
import { workoutProgress } from '../src/persistence/activeWorkout.js'
import { routineEntry } from '../src/persistence/appOperations.js'
import { STATE_KEY } from '../src/persistence/model.js'
import { memoryStorage } from './fixtures/legacyStorage.js'
import { dashboardFixture } from './fixtures/dashboardState.js'

const routineId = 'routine:workout'
const id = 'session:first'
const press = { id: 'local:barbell-bench-press', name: 'Barbell bench press', instructions: ['Lower the bar with control.'] }
const setup = async (storage = memoryStorage()) => {
  const store = createAppStore({ storage, now: () => new Date(2026, 10, 18, 12) })
  await store.start()
  const first = { ...routineEntry(press, 'entry:first'), prescription: { setCount: 3, reps: 8, weightKg: 60 } }
  const second = routineEntry(press, 'entry:second')
  await store.changeRoutine(store.getSnapshot().revision, { id: routineId, name: 'Upper Body A', entries: [first, second] })
  return { store, storage }
}
const state = store => store.getSnapshot().state
const change = (store, action, input = {}) => store.activeWorkout(store.getSnapshot().revision, { id, action, ...input })
const start = store => change(store, 'start', { routineId })
const log = (store, input = {}) => change(store, 'log', { entryId: 'entry:first', setId: 'set:first', reps: 8, weightKg: 60, ...input })

describe('active workouts', () => {
  it('starts explicitly once and owns an independent snapshot after source edits and deletion', async () => {
    const { store, storage } = await setup()
    expect(state(store).activeSession).toBeNull()
    expect((await start(store)).ok).toBe(true)
    const snapshot = structuredClone(state(store).activeSession)
    expect(snapshot).toMatchObject({ id, routineId, routineName: 'Upper Body A', currentEntryId: 'entry:first' })
    expect(workoutProgress(snapshot)).toEqual({ sets: 0, volumeKg: 0, exercises: 0, unfinished: 2 })
    expect((await start(store)).code).toBe('workout-already-active')
    expect((await change(store, 'start', { id: 'different', routineId })).code).toBe('workout-already-active')
    const base = state(store).routines[0]
    await store.changeRoutine(store.getSnapshot().revision, { id: routineId, base, name: 'Renamed', entries: base.entries.slice(1) })
    await store.changeRoutine(store.getSnapshot().revision, { action: 'delete', id: routineId, base: state(store).routines[0] })
    const reopened = createAppStore({ storage })
    await reopened.start()
    expect(state(reopened).routines).toHaveLength(0)
    expect(state(reopened).activeSession).toEqual(snapshot)
    expect((await log(reopened)).ok).toBe(true)
  })

  it('validates actuals independently, edits and removes a set, and retains exercise and target selection on reopen', async () => {
    const { store, storage } = await setup()
    await start(store)
    for (const invalid of [{ reps: undefined }, { weightKg: undefined }, { reps: 0 }, { reps: 1.5 }, { weightKg: -1 }, { weightKg: Infinity }]) {
      expect((await log(store, invalid)).code).toBe('invalid-workout-set')
    }
    expect((await log(store, { weightKg: 62.5 })).ok).toBe(true)
    expect((await log(store, { setId: 'set:extra', reps: 6, weightKg: 0 })).ok).toBe(true)
    expect((await log(store, { entryId: 'entry:second', setId: 'set:second', reps: 5, weightKg: 12 })).ok).toBe(true)
    const base = state(store).activeSession.entries[0].observation.sets[0]
    expect((await log(store, { base, reps: 7, weightKg: 62.5 })).ok).toBe(true)
    expect((await change(store, 'remove', { entryId: 'entry:first', setId: base.id, base })).code).toBe('workout-edit-conflict')
    const extra = state(store).activeSession.entries[0].observation.sets[1]
    expect(extra.load.kg).toBe(0)
    await change(store, 'remove', { entryId: 'entry:first', setId: extra.id, base: extra })
    await change(store, 'targets', { entryId: 'entry:first', base: { setCount: 3, reps: 8, weightKg: 60 }, targets: { reps: 9, weightKg: 0 } })
    await change(store, 'select', { entryId: 'entry:second' })
    const reopened = createAppStore({ storage })
    await reopened.start()
    const session = state(reopened).activeSession
    expect(session).toMatchObject({ currentEntryId: 'entry:second' })
    expect(session.entries[0].prescription).toEqual({ setCount: 3, reps: 8, weightKg: 60 })
    expect(session.entries[0].targets).toEqual({ reps: 9, weightKg: 0 })
    expect(session.entries[0].observation.sets[0]).toMatchObject({ id: base.id, reps: 7 })
    expect(workoutProgress(session)).toEqual({ sets: 2, volumeKg: 497.5, exercises: 2, unfinished: 0 })
  })

  it('completes only saved observations atomically and cannot reward them twice', async () => {
    const { store } = await setup()
    await start(store)
    expect((await change(store, 'complete')).code).toBe('empty-workout')
    await log(store, { reps: 9, weightKg: 60.5 })
    const attempt = await change(store, 'complete')
    expect(attempt).toMatchObject({ ok: true, session: {
      id, source: 'recorded', totalExercises: 2, exercisesCompleted: 1, volumeKg: 544.5, xpEarned: 10,
    } })
    expect(state(store).activeSession).toBeNull()
    expect(state(store).progression.personalRecords[0]).toMatchObject({ bestWeightKg: 60.5, bestVolumeKg: 544.5 })
    expect((await change(store, 'complete')).code).toBe('already-completed')
    expect(state(store).completedSessions).toHaveLength(1)
    expect(state(store).progression).toMatchObject({ xp: 10, streak: 1 })
  })

  it('awards the existing every-exercise bonus even with unfinished set targets', async () => {
    const { store } = await setup()
    await start(store)
    await log(store)
    await log(store, { entryId: 'entry:second', setId: 'set:other', weightKg: 0 })
    expect(workoutProgress(state(store).activeSession).unfinished).toBe(1)
    expect(await change(store, 'complete')).toMatchObject({ ok: true, session: { xpEarned: 70, volumeKg: 480 } })
  })

  it('does not accept invented reps for a timed-only catalog movement', async () => {
    const { store } = await setup()
    const base = state(store).routines[0]
    const plank = routineEntry({ id: 'local:plank', name: 'Plank', movement: 'trunk stability' }, 'entry:first')
    await store.changeRoutine(store.getSnapshot().revision, { id: routineId, base, name: base.name, entries: [plank] })
    await start(store)
    expect((await log(store)).code).toBe('invalid-workout-set')
    expect(workoutProgress(state(store).activeSession).sets).toBe(0)
  })

  it('preserves data on failed writes and reconciles an uncertain completion by read-back', async () => {
    const { store, storage } = await setup()
    await start(store)
    const fail = vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('Synthetic failure') })
    expect((await log(store)).code).toBe('write-failed')
    expect(workoutProgress(state(store).activeSession).sets).toBe(0)
    fail.mockRestore()
    await log(store)
    const original = state(store)
    const denied = vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('Synthetic failure') })
    expect((await change(store, 'complete')).code).toBe('write-failed')
    expect((await change(store, 'discard')).code).toBe('write-failed')
    expect(state(store)).toEqual(original)
    denied.mockRestore()
    const set = storage.setItem
    const get = storage.getItem
    let unread = false
    const reading = vi.spyOn(storage, 'getItem').mockImplementation(key => {
      if (key === STATE_KEY && unread) { unread = false; throw new Error('Synthetic read-back failure') }
      return get(key)
    })
    const writing = vi.spyOn(storage, 'setItem').mockImplementation((key, value) => { set(key, value); unread = true })
    expect((await change(store, 'complete')).ok).toBe(true)
    expect(state(store).activeSession).toBeNull()
    expect((await change(store, 'complete')).code).toBe('already-completed')
    writing.mockRestore()
    reading.mockRestore()
  })

  it('rejects competing starts and writes, and discards only the reviewed session without history or rewards', async () => {
    const fixture = dashboardFixture()
    const storage = memoryStorage({ [STATE_KEY]: JSON.stringify(fixture) })
    const first = createAppStore({ storage })
    const second = createAppStore({ storage })
    await first.start()
    await second.start()
    const routineId = fixture.routines[0].id
    expect((await change(first, 'start', { routineId })).ok).toBe(true)
    expect((await change(second, 'start', { id: 'other', routineId })).code).toBe('state-changed')
    const entryId = state(first).activeSession.entries[0].id
    expect((await log(first, { entryId })).ok).toBe(true)
    expect((await change(second, 'discard')).code).toBe('state-changed')
    expect((await change(second, 'discard')).ok).toBe(true)
    expect((await log(first, { entryId })).code).toBe('state-changed')
    expect((await log(first, { entryId })).code).toBe('workout-unavailable')
    expect(state(first).completedSessions).toEqual(fixture.completedSessions)
    expect(state(first).progression).toEqual(fixture.progression)
  })
})
