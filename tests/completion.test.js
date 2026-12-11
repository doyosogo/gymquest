import { describe, expect, it, vi } from 'vitest'
import { emptyState, observationMetrics, STATE_KEY, validateState } from '../src/persistence/model.js'
import { compareRecord, createEntityId, persistCompletion, prepareCompletion } from '../src/persistence/completion.js'
import { createPersistence } from '../src/persistence/repository.js'
import { memoryStorage } from './fixtures/legacyStorage.js'

const timestamp = '2026-05-31T10:00:00.000Z'
const completedAt = '2026-05-31T10:45:00.000Z'
const lift = { name: 'demo press', exerciseId: 'exercise:press' }

function proposal(id = 'session:demo') {
  return {
    id, routineId: 'routine:demo', routineName: 'Demo One', startedAt: timestamp, completedAt,
    totalExercises: 1,
    entries: [{
      id: 'entry:press',
      exercise: { ...lift },
      observation: {
        kind: 'individual-sets',
        sets: [
          { id: 'set:1', reps: 8, load: { kind: 'external', kg: 60.5 } },
          { id: 'set:2', reps: 6, load: { kind: 'external', kg: 62.25 } },
          { id: 'set:3', reps: 5, load: { kind: 'bodyweight' } },
          { id: 'set:4', reps: 4, load: { kind: 'unknown' } },
          { id: 'set:5', reps: 8, load: { kind: 'external', kg: 0 } },
        ],
      },
    }],
  }
}

describe('workout calculations and completion', () => {
  it('calculates aggregate and individual external volume without inventing weight for bodyweight or unknown loads', () => {
    expect(observationMetrics({ kind: 'legacy-aggregate', setCount: 3, reps: 8, weightKg: 60 }))
      .toEqual({ volumeKg: 1440, maxWeightKg: 60 })
    const entries = proposal().entries
    expect(observationMetrics(entries[0].observation)).toEqual({ volumeKg: 857.5, maxWeightKg: 62.25 })
    entries[0].observation.sets = entries[0].observation.sets.filter(set => set.load.kind !== 'external')
    expect(observationMetrics(entries[0].observation)).toEqual({ volumeKg: 0, maxWeightKg: null })
  })

  it.each([
    { reps: 0 }, { reps: -1 }, { reps: 2.5 }, { reps: '8' }, { reps: Infinity },
    { load: { kind: 'external', kg: -1 } }, { load: { kind: 'external', kg: NaN } },
    { load: { kind: 'external', kg: Infinity } }, { load: { kind: 'external', kg: '60' } },
    { load: { kind: 'bodyweight', kg: 50 } }, { loggedAt: '2026-02-30T00:00:00.000Z' },
    { loggedAt: '2026-05-31T11:00:00.000Z' },
  ])('rejects an invalid set at completion (%j)', (patch) => {
    const input = proposal()
    Object.assign(input.entries[0].observation.sets[0], patch)
    expect(prepareCompletion(emptyState(), input)).toMatchObject({ ok: false, code: 'invalid-completion' })
  })

  it('rejects mixed observation representations and duplicate set events', () => {
    const input = proposal()
    const aggregate = { kind: 'legacy-aggregate', setCount: 3, reps: 8, weightKg: 60 }
    input.entries.push({ id: 'entry:aggregate', exercise: lift, observation: aggregate })
    input.totalExercises = 2
    expect(prepareCompletion(emptyState(), input).ok).toBe(false)
    input.entries[1].observation = structuredClone(input.entries[0].observation)
    expect(prepareCompletion(emptyState(), input).ok).toBe(false)
    input.entries.pop()
    Object.assign(input.entries[0].observation, { setCount: 3, weightKg: 60 })
    expect(prepareCompletion(emptyState(), input).ok).toBe(false)
  })

  it('compares maximum recorded load and volume independently', () => {
    const first = compareRecord(undefined, { volumeKg: 800, maxWeightKg: 70 }, timestamp)
    expect(compareRecord(first, { volumeKg: 400, maxWeightKg: 60 }, completedAt)).toBe(first)
    expect(compareRecord(first, { volumeKg: 900, maxWeightKg: 65 }, completedAt)).toEqual({
      bestWeightKg: 70, bestVolumeKg: 900, updatedAt: completedAt,
    })
    expect(compareRecord(first, { volumeKg: 600, maxWeightKg: 75 }, completedAt)).toMatchObject({
      bestWeightKg: 75, bestVolumeKg: 800,
    })
    expect(compareRecord(undefined, { volumeKg: 0, maxWeightKg: null }, completedAt)).toBeUndefined()
  })

  it('prepares a detached snapshot and does not associate records by display name', () => {
    const input = proposal(createEntityId())
    expect(proposal(createEntityId()).id).not.toBe(input.id)
    const state = emptyState()
    state.routines.push({
      id: 'routine:demo', name: 'Demo One', entries: [{ id: 'entry:press', exercise: input.entries[0].exercise }],
    })
    state.progression.personalRecords.push({
      id: 'legacy:pr:0', legacyNameKey: 'demo press', exercise: { name: 'demo press' }, bestWeightKg: 80, bestVolumeKg: 400,
    })
    expect(validateState(state).ok).toBe(true)
    const prepared = prepareCompletion(state, input)
    expect(prepared).toMatchObject({ ok: true, status: 'prepared', session: { id: input.id, xpEarned: 60 } })
    expect(prepared.state.progression.personalRecords).toMatchObject([
      { id: 'legacy:pr:0', bestWeightKg: 80 },
      { id: 'pr:exercise:press', bestWeightKg: 62.25, bestVolumeKg: 857.5 },
    ])
    expect(state.completedSessions).toEqual([])
    expect(state.progression.xp).toBe(0)
    state.routines[0].name = 'Edited routine'
    state.routines[0].entries[0].exercise.name = 'Edited exercise'
    input.entries[0].observation.sets[0].load.kg = 12
    expect(prepared.session.routineName).toBe('Demo One')
    expect(prepared.session.entries[0].exercise.name).toBe('demo press')
    expect(prepared.session.entries[0].observation.sets[0].load.kg).toBe(60.5)
  })

  it('completes the matching draft once while leaving existing achievement and quest claims intact', () => {
    const input = proposal()
    const state = emptyState()
    state.activeSession = {
      id: input.id, source: 'recorded', startedAt: timestamp, updatedAt: timestamp,
      routineId: input.routineId, routineName: 'Draft name', entries: structuredClone(input.entries),
    }
    state.progression.xp = 100
    state.progression.achievements.push({ id: 'first-quest', unlockedAt: timestamp })
    state.progression.rewardClaims.push({ id: 'quest:1', questId: 'weekly-training', periodId: '2026-W22' })
    const storage = memoryStorage()
    const repository = createPersistence(storage)
    expect(repository.write(state, null).ok).toBe(true)
    expect(persistCompletion(repository, { ...input, id: 'session:other' }).code).toBe('active-session-mismatch')
    expect(persistCompletion(repository, input)).toMatchObject({
      ok: true, status: 'completed', session: { routineName: 'Draft name', volumeKg: 857.5 },
    })
    expect(persistCompletion(createPersistence(storage), input)).toEqual({ ok: false, code: 'already-completed' })
    const saved = repository.read().state
    expect(saved.completedSessions).toHaveLength(1)
    expect(saved.activeSession).toBeNull()
    expect(saved.progression).toMatchObject({
      xp: 160, achievements: state.progression.achievements, rewardClaims: state.progression.rewardClaims,
    })
  })

  it('awards partial-session XP without a full routine bonus', () => {
    const input = proposal()
    input.totalExercises = 3
    expect(prepareCompletion(emptyState(), input)).toMatchObject({
      ok: true, session: { exercisesCompleted: 1, totalExercises: 3, xpEarned: 10 },
    })
  })

  it('uses a stable ID to reconcile a completion after an unreadable write acknowledgement', () => {
    const storage = memoryStorage()
    const repository = createPersistence(storage)
    repository.write(emptyState(), null)
    const originalSet = storage.setItem
    vi.spyOn(storage, 'setItem').mockImplementationOnce((key, raw) => {
      originalSet(key, raw)
      vi.spyOn(storage, 'getItem').mockImplementationOnce(() => { throw new Error('acknowledgement unavailable') })
    })
    const input = proposal()
    expect(persistCompletion(repository, input)).toEqual({ ok: false, code: 'write-unverified' })
    expect(persistCompletion(repository, input)).toEqual({ ok: false, code: 'already-completed' })
    expect(repository.read().state.progression.xp).toBe(60)
  })

  it('does not report success or grant XP when the persisted completion fails', () => {
    const storage = memoryStorage()
    const repository = createPersistence(storage)
    repository.write(emptyState(), null)
    const previous = storage.getItem(STATE_KEY)
    vi.spyOn(storage, 'setItem').mockImplementationOnce(() => { throw new Error('write failed') })
    const input = proposal()
    expect(persistCompletion(repository, input)).toMatchObject({ ok: false, code: 'write-failed' })
    expect(storage.getItem(STATE_KEY)).toBe(previous)
    const retry = persistCompletion(repository, input)
    expect(retry).toMatchObject({ ok: true, state: { progression: { xp: 60 } } })
    expect(retry.state.completedSessions).toHaveLength(1)
  })
})
