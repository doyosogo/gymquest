import { describe, it, expect, vi } from 'vitest'
import { createAppStore } from '../src/persistence/appStore.js'
import { BACKUP_KEY, STATE_KEY, emptyState } from '../src/persistence/model.js'
import { achievementEligibility, getWeeklyQuestProgress } from '../src/utils/questUtils.js'
import { legacyValues, memoryStorage } from './fixtures/legacyStorage.js'

const today = new Date(2026, 4, 31, 12)
const now = () => today
const exercise = { name: 'demo press', id: 'demo-a', target: 'chest', instructions: ['Pause briefly.'] }
const routineInput = { id: 'routine:demo', name: 'Demo routine', exercises: [exercise] }
const log = { sets: '3', reps: '8', weight: '25.5' }
const active = store => store.getSnapshot()
const saved = store => active(store).state
const confirm = (store, accept = false) => store.confirmMigration(active(store).plan.legacySnapshot, accept)

async function withRoutine(storage = memoryStorage()) {
  const store = createAppStore({ storage, now })
  await store.start()
  await store.saveRoutine(active(store).revision, routineInput)
  return { store, storage }
}

function complete(store, id, values = log) {
  const routine = saved(store).routines[0]
  return store.completeWorkout(active(store).revision, {
    id, routineId: routine.id, logs: { [routine.entries[0].id]: values },
  })
}

describe('application startup and recovery', () => {
  it('initialises fresh storage once for repeated startup calls and loads it on a new mount', async () => {
    const storage = memoryStorage()
    const setItem = vi.spyOn(storage, 'setItem')
    const store = createAppStore({ storage })
    const first = store.start()
    expect(store.start()).toBe(first)
    await first
    expect(saved(store)).toEqual(emptyState())
    const next = createAppStore({ storage })
    await next.start()
    expect(saved(next)).toEqual(emptyState())
    expect(setItem.mock.calls.map(([key]) => key)).toEqual([STATE_KEY])
  })

  it('requires consent, verifies backup, preserves legacy eligibility and never reimports', async () => {
    const values = legacyValues()
    const storage = memoryStorage(values)
    const writes = vi.spyOn(storage, 'setItem')
    const store = createAppStore({ storage, now })
    await store.start()
    expect(active(store)).toMatchObject({ phase: 'migration', plan: { status: 'ready' } })
    expect(writes).not.toHaveBeenCalled()
    expect((await confirm(store)).ok).toBe(true)
    const versioned = saved(store)
    expect(versioned.progression.xp).toBe(220)
    expect(achievementEligibility(versioned)).toMatchObject({ first: true, streakSeven: true })
    expect(versioned.progression.achievements).toEqual([])
    expect(getWeeklyQuestProgress(versioned, new Date(2026, 4, 29, 12))).toMatchObject({ claimed: true })
    const backup = storage.getItem(BACKUP_KEY)
    expect(JSON.parse(backup).raw).toEqual(values)
    for (const [key, value] of Object.entries(values)) expect(storage.getItem(key)).toBe(value)
    const next = createAppStore({ storage })
    await next.start()
    expect(saved(next)).toEqual(versioned)
    expect(writes.mock.calls.map(([key]) => key)).toEqual([BACKUP_KEY, STATE_KEY])
  })

  it.each([BACKUP_KEY, STATE_KEY])('keeps the preview and legacy data after a migration write fails at %s', async key => {
    const values = legacyValues()
    const storage = memoryStorage(values)
    const set = storage.setItem
    const failure = vi.spyOn(storage, 'setItem').mockImplementation((name, value) => {
      if (name === key) throw new Error('synthetic failure')
      set(name, value)
    })
    const store = createAppStore({ storage })
    await store.start()
    expect((await confirm(store)).code).toBe(key === BACKUP_KEY ? 'backup-failed' : 'write-failed')
    expect(active(store).phase).toBe('migration')
    expect(storage.getItem(STATE_KEY)).toBeNull()
    expect(storage.getItem('workouts')).toBe(values.workouts)
    failure.mockRestore()
    expect((await confirm(store)).ok).toBe(true)
  })

  it('requires a fresh preview when a legacy writer changes data before confirmation', async () => {
    const storage = memoryStorage(legacyValues())
    const store = createAppStore({ storage })
    await store.start()
    storage.setItem('xp', '221')
    expect((await confirm(store)).code).toBe('legacy-changed')
    expect(storage.getItem(BACKUP_KEY)).toBeNull()
    expect(active(store).plan.state.progression.xp).toBe(221)
    await confirm(store)
    expect(saved(store).progression.xp).toBe(221)
  })

  it('requires additional review for malformed legacy data and exports the original strings', async () => {
    const storage = memoryStorage({ workouts: '{broken', xp: '220', unrelated: 'exclude-this' })
    const store = createAppStore({ storage })
    await store.start()
    expect(active(store).plan.status).toBe('recoverable')
    expect((await confirm(store)).code).toBe('recovery-review-required')
    expect(store.exportBackup().data.keys).toEqual({ workouts: '{broken', xp: '220' })
    await confirm(store, true)
    expect(saved(store).progression.xp).toBe(220)
    const exported = store.exportBackup().data
    expect(exported).toMatchObject({ format: 'gymquest-local-backup', schemaVersion: 1 })
    expect(Object.keys(exported.keys).sort()).toEqual([BACKUP_KEY, STATE_KEY, 'workouts', 'xp'].sort())
  })

  it.each([['{broken', 'invalid-json'], ['{"schemaVersion":8}', 'unsupported-version']])(
    'blocks writes and exports the raw state when recovery is needed (%s)', async (raw, code) => {
      const storage = memoryStorage({ [STATE_KEY]: raw, ...legacyValues() })
      const store = createAppStore({ storage })
      await store.start()
      expect(active(store)).toMatchObject({ phase: 'recovery', code })
      expect((await store.saveRoutine(null, routineInput)).code).toBe(code)
      expect(store.exportBackup().data.keys[STATE_KEY]).toBe(raw)
      expect(storage.getItem(BACKUP_KEY)).toBeNull()
    },
  )

  it('reports unavailable storage without exposing data or offering an empty substitute', async () => {
    const store = createAppStore()
    await store.start()
    expect(active(store)).toMatchObject({ phase: 'recovery', code: 'storage-unavailable' })
    expect(store.exportBackup().ok).toBe(false)
  })
})

describe('application workouts and progression', () => {
  it('persists catalog metadata, snapshots and distinct aggregate sessions without legacy writes', async () => {
    const storage = memoryStorage()
    const writes = vi.spyOn(storage, 'setItem')
    const { store } = await withRoutine(storage)
    const reloaded = createAppStore({ storage, now })
    await reloaded.start()
    expect(saved(reloaded).routines[0].entries[0].catalog).toEqual(exercise)
    const first = await complete(reloaded, 'session:1')
    expect(first).toMatchObject({
      ok: true, session: { source: 'logged-aggregate', volumeKg: 612, xpEarned: 60,
        entries: [{ observation: { kind: 'aggregate', setCount: 3, reps: 8, weightKg: 25.5 } }] },
    })
    expect((await complete(reloaded, 'session:1')).code).toBe('already-completed')
    expect((await complete(reloaded, 'session:2', { ...log, weight: '0' })).ok).toBe(true)
    expect(saved(reloaded).progression).toMatchObject({
      xp: 120, streak: 1, personalRecords: [{ bestWeightKg: 25.5, bestVolumeKg: 612 }],
    })
    expect(saved(reloaded).completedSessions.map(session => session.volumeKg)).toEqual([612, 0])
    expect(saved(store).completedSessions).toEqual([])
    expect(writes.mock.calls.every(([key]) => key === STATE_KEY)).toBe(true)
  })

  it('preserves legacy history and unresolved PRs when a newer workout uses a resolved provider ID', async () => {
    const storage = memoryStorage(legacyValues())
    const store = createAppStore({ storage, now })
    await store.start()
    await confirm(store)
    const history = saved(store).completedSessions
    expect((await complete(store, 'session:new')).ok).toBe(true)
    expect(saved(store).completedSessions.slice(0, 2)).toEqual(history)
    expect(saved(store).progression.personalRecords).toMatchObject([
      { legacyNameKey: 'demo press', bestWeightKg: 60 }, { bestWeightKg: 25.5 },
    ])
    // The source routine has two slots. A single complete row earns partial workout XP.
    expect(saved(store).progression.xp).toBe(230)
  })

  it('leaves submitted values and previously saved totals intact on failure, then permits a retry', async () => {
    const { store, storage } = await withRoutine()
    const before = storage.getItem(STATE_KEY)
    const input = { ...log }
    vi.spyOn(storage, 'setItem').mockImplementationOnce(() => { throw new Error('synthetic failure') })
    expect((await complete(store, 'session:retry', input)).code).toBe('write-failed')
    expect(storage.getItem(STATE_KEY)).toBe(before)
    expect(input).toEqual(log)
    expect(saved(store).progression.xp).toBe(0)
    expect(saved(store).completedSessions).toEqual([])
    expect((await complete(store, 'session:retry', input)).ok).toBe(true)
    expect(saved(store).progression.xp).toBe(60)
  })

  it('commits a weekly claim and XP together, preserving both on a failure', async () => {
    const { store, storage } = await withRoutine()
    await complete(store, 'session:1')
    await complete(store, 'session:2')
    await complete(store, 'session:3')
    const claim = () => store.claimWeekly(active(store).revision, getWeeklyQuestProgress(saved(store), now()).periodId)
    const before = storage.getItem(STATE_KEY)
    vi.spyOn(storage, 'setItem').mockImplementationOnce(() => { throw new Error('synthetic failure') })
    expect((await claim()).code).toBe('write-failed')
    expect(storage.getItem(STATE_KEY)).toBe(before)
    expect(saved(store).progression).toMatchObject({ xp: 180, rewardClaims: [] })
    expect((await claim()).ok).toBe(true)
    expect((await claim()).code).toBe('already-claimed')
    expect(saved(store).progression).toMatchObject({ xp: 280, rewardClaims: [{ xpAwarded: 100 }] })
  })

  it('verifies an uncertain reward acknowledgement and recognises the competing claim under the same lock', async () => {
    const { store, storage } = await withRoutine()
    await complete(store, 'session:1')
    await complete(store, 'session:2')
    await complete(store, 'session:3')
    let tail = Promise.resolve()
    const lockNames = []
    const locks = { request(name, options, action) {
      lockNames.push([name, options.mode])
      const current = tail.then(action)
      tail = current.catch(() => {})
      return current
    } }
    const first = createAppStore({ storage, now, locks })
    const other = createAppStore({ storage, now, locks })
    await Promise.all([first.start(), other.start()])
    const revision = active(first).revision
    const period = getWeeklyQuestProgress(saved(first), now()).periodId
    const get = storage.getItem
    const set = storage.setItem
    let failReadBack = false
    const read = vi.spyOn(storage, 'getItem').mockImplementation(key => {
      if (key === STATE_KEY && failReadBack) {
        failReadBack = false
        throw new Error('Synthetic acknowledgement failure')
      }
      return get(key)
    })
    const write = vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
      set(key, value)
      failReadBack = true
    })
    const [winner, loser] = await Promise.all([
      first.claimWeekly(revision, period), other.claimWeekly(revision, period),
    ])
    expect(winner.ok).toBe(true)
    expect(loser.code).toBe('already-claimed')
    expect(active(other).notice).toBe(null)
    expect((await other.claimWeekly(active(other).revision, period)).code).toBe('already-claimed')
    expect(saved(other).progression).toMatchObject({ xp: 280, rewardClaims: [{ xpAwarded: 100 }] })
    expect(write).toHaveBeenCalledTimes(1)
    expect(new Set(lockNames.map(call => JSON.stringify(call))).size).toBe(1)
    read.mockRestore()
    write.mockRestore()
  })

  it('keeps real revision-conflict feedback when the weekly reward is still available', async () => {
    const { store, storage } = await withRoutine()
    await complete(store, 'session:1')
    await complete(store, 'session:2')
    await complete(store, 'session:3')
    const stale = active(store).revision
    const period = getWeeklyQuestProgress(saved(store), now()).periodId
    const other = createAppStore({ storage, now })
    await other.start()
    expect((await other.saveRoutine(active(other).revision, { ...routineInput, id: 'routine:other' })).ok).toBe(true)
    const before = storage.getItem(STATE_KEY)
    expect((await store.claimWeekly(stale, period)).code).toBe('state-changed')
    expect(active(store).notice).toBe('tab-conflict')
    expect(storage.getItem(STATE_KEY)).toBe(before)
    expect((await store.claimWeekly(active(store).revision, period)).ok).toBe(true)
    expect(saved(store).progression.xp).toBe(280)
  })

  it('rejects partial numeric rows without changing prior state', async () => {
    const { store } = await withRoutine()
    expect((await complete(store, 'session:bad', { ...log, weight: '' })).code).toBe('invalid-log')
    expect((await complete(store, 'session:bad', { ...log, sets: '2.5' })).code).toBe('invalid-log')
    expect(saved(store).completedSessions).toEqual([])
  })
})

describe('tab coordination', () => {
  it('passes writes through the same exclusive Web Lock and rejects a stale revision', async () => {
    const calls = []
    const locks = { async request(name, options, action) {
      calls.push([name, options.mode])
      return action()
    } }
    const storage = memoryStorage()
    const first = createAppStore({ storage, locks })
    const second = createAppStore({ storage, locks })
    await first.start()
    await second.start()
    const stale = active(second).revision
    await first.saveRoutine(active(first).revision, routineInput)
    expect((await second.saveRoutine(stale, { ...routineInput, id: 'other' })).code).toBe('state-changed')
    expect(saved(second).routines).toHaveLength(1)
    expect(calls).toEqual(Array(4).fill(['gymquest:persistence', 'exclusive']))
  })

  it('refreshes from a storage event and reports the single-tab fallback and later legacy edits', async () => {
    const { store, storage } = await withRoutine()
    const other = createAppStore({ storage, now })
    await other.start()
    expect(active(other).coordinated).toBe(false)
    const stale = active(other).revision
    await complete(store, 'session:1')
    other.onStorage(STATE_KEY)
    expect(active(other)).toMatchObject({ notice: 'tab-updated', state: { progression: { xp: 60 } } })
    expect((await other.saveRoutine(stale, { ...routineInput, id: 'other' })).code).toBe('state-changed')
    storage.setItem('xp', '999')
    other.onStorage('xp')
    expect(active(other)).toMatchObject({ notice: 'legacy-changed', state: { progression: { xp: 60 } } })
  })
})
