import { describe, expect, it, vi } from 'vitest'
import { readRest, DEFAULT_REST } from '../src/persistence/restTimer.js'
import { createAppStore } from '../src/persistence/appStore.js'
import { STATE_KEY, validateState } from '../src/persistence/model.js'
import { dashboardFixture } from './fixtures/dashboardState.js'
import { memoryStorage } from './fixtures/legacyStorage.js'

const epoch = Date.UTC(2026, 0, 12, 12)
const sessionId = 'timer:workout'
const revision = store => store.getSnapshot().revision
const state = store => store.getSnapshot().state
const restOf = store => state(store).activeSession?.rest ?? DEFAULT_REST

async function setup() {
  let time = epoch
  const now = () => new Date(time)
  const storage = memoryStorage({ [STATE_KEY]: JSON.stringify(dashboardFixture({ now: now() })) })
  const store = createAppStore({ storage, now })
  await store.start()
  const change = (action, data = {}) => store.activeWorkout(revision(store), { id: sessionId, action, ...data })
  await change('start', { routineId: 'upper' })
  const entryId = state(store).activeSession.entries[0].id
  return {
    store, storage, now, change,
    timer: (command, extra) => change('rest', { command, base: restOf(store), ...extra }),
    log: input => change('log', { entryId, setId: 'set:one', reps: 8, weightKg: 60, ...input }),
    elapse: ms => { time += ms },
  }
}

describe('persisted rest timer', () => {
  it('starts default rest atomically on a verified new set and recovers from elapsed real time', async () => {
    const { store, storage, now, log, elapse } = await setup()
    expect(readRest(restOf(store), epoch)).toEqual({ status: 'idle', remainingMs: 0 })
    const writes = vi.spyOn(storage, 'setItem')
    expect((await log()).ok).toBe(true)
    expect(writes).toHaveBeenCalledTimes(1)
    expect(restOf(store).countdown).toEqual({ status: 'running', endsAt: epoch + 90000, spanMs: 90000 })
    elapse(32000)
    const reopened = createAppStore({ storage, now })
    await reopened.start()
    expect(state(reopened).activeSession.id).toBe(sessionId)
    expect(readRest(restOf(reopened), now().getTime())).toEqual({ status: 'running', remainingMs: 58000 })
    elapse(63000)
    expect(readRest(restOf(reopened), now().getTime())).toEqual({ status: 'complete', remainingMs: 0 })
    expect(writes).toHaveBeenCalledTimes(1)
  })

  it('pauses, adjusts, resumes, resets and skips using the configured duration', async () => {
    const { store, now, timer, elapse } = await setup()
    await timer('settings', { durationSeconds: 60, autoStart: false })
    await timer('start')
    elapse(14000)
    await timer('pause')
    elapse(900000)
    expect(readRest(restOf(store), now().getTime())).toEqual({ status: 'paused', remainingMs: 46000 })
    await timer('adjust', { seconds: 15 })
    await timer('resume')
    elapse(6000)
    await timer('adjust', { seconds: -15 })
    expect(readRest(restOf(store), now().getTime())).toEqual({ status: 'running', remainingMs: 40000 })
    await timer('reset')
    expect(readRest(restOf(store), now().getTime())).toEqual({ status: 'paused', remainingMs: 60000 })
    await timer('skip')
    expect(readRest(restOf(store), now().getTime()).status).toBe('idle')
    await timer('settings', { durationSeconds: 10, autoStart: false })
    await timer('start')
    await timer('adjust', { seconds: -15 })
    expect(readRest(restOf(store), now().getTime()).status).toBe('complete')
  })

  it('leaves the deadline alone for edits, removals, and new sets with auto-start disabled', async () => {
    const { store, change, log, timer, elapse } = await setup()
    await log()
    const initial = restOf(store).countdown
    elapse(2000)
    const entry = state(store).activeSession.entries[0]
    await log({ base: entry.observation.sets[0], reps: 7 })
    expect(restOf(store).countdown).toEqual(initial)
    await change('remove', { entryId: entry.id, setId: 'set:one', base: state(store).activeSession.entries[0].observation.sets[0] })
    expect(restOf(store).countdown).toEqual(initial)
    await timer('settings', { durationSeconds: 120, autoStart: false })
    await log()
    expect(restOf(store).countdown).toEqual(initial)
    expect(restOf(store).durationSeconds).toBe(120)
  })

  it('preserves the previously saved state on failed set or timer writes and rejects invalid timer data', async () => {
    const { store, storage, log, timer } = await setup()
    const baseline = state(store)
    const denied = vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('Synthetic failure') })
    expect((await log()).code).toBe('write-failed')
    expect((await timer('start')).code).toBe('write-failed')
    expect(state(store)).toEqual(baseline)
    denied.mockRestore()
    expect((await timer('settings', { durationSeconds: 0, autoStart: true })).code).toBe('invalid-workout-rest')
    const damaged = structuredClone(state(store))
    damaged.activeSession.rest = { ...DEFAULT_REST, countdown: { status: 'running', endsAt: -1, spanMs: 90000 } }
    expect(validateState(damaged).issues).toContain('activeSession')
    expect((await log()).ok).toBe(true)
    expect(readRest(restOf(store), epoch - 300000).remainingMs).toBe(90000)
  })

  it('rejects stale revisions and stale timer baselines after another tab changes the timer', async () => {
    const { store, storage, now, timer } = await setup()
    const peer = createAppStore({ storage, now })
    await peer.start()
    const stale = revision(peer)
    const input = { id: sessionId, action: 'rest', command: 'start', base: DEFAULT_REST }
    await timer('start')
    expect((await peer.activeWorkout(stale, input)).code).toBe('state-changed')
    expect((await peer.activeWorkout(revision(peer), input)).code).toBe('workout-rest-conflict')
    expect(restOf(peer)).toEqual(restOf(store))
  })

  it('clears a timer with its session and refuses to apply old commands to another workout', async () => {
    const { store, change, log, timer } = await setup()
    await log()
    const previous = restOf(store)
    expect((await change('complete')).ok).toBe(true)
    expect(state(store).activeSession).toBeNull()
    expect(state(store).completedSessions.at(-1).rest).toBeUndefined()
    await change('start', { id: 'timer:other', routineId: 'lower' })
    expect(restOf(store)).toEqual(DEFAULT_REST)
    expect((await change('rest', { command: 'skip', base: previous })).code).toBe('already-completed')
    const xp = state(store).progression.xp
    await change('rest', { id: 'timer:other', base: DEFAULT_REST, command: 'start' })
    expect((await change('discard', { id: 'timer:other' })).ok).toBe(true)
    expect(state(store).activeSession).toBeNull()
    expect(state(store).progression.xp).toBe(xp)
    expect((await timer('start')).code).toBe('already-completed')
  })
})
