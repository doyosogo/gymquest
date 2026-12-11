import { describe, expect, it, vi } from 'vitest'
import { BACKUP_KEY, STATE_KEY } from '../src/persistence/model.js'
import { createPersistence } from '../src/persistence/repository.js'
import { prepareMigration } from '../src/persistence/migration.js'
import { legacyValues, memoryStorage } from './fixtures/legacyStorage.js'

describe('legacy migration', () => {
  it('preserves history, authoritative progression and claim markers without issuing rewards', () => {
    const values = legacyValues()
    const storage = memoryStorage({ ...values, other: 'unrelated' })
    const repository = createPersistence(storage)
    const plan = repository.planMigration()
    expect(plan).toMatchObject({ ok: true, status: 'ready', report: {
      imported: { routines: 2, completedSessions: 2, personalRecords: 1, rewardClaims: 1 },
    } })
    expect(storage.getItem(BACKUP_KEY)).toBeNull()
    expect(storage.getItem(STATE_KEY)).toBeNull()
    expect(prepareMigration(plan.legacySnapshot)).toMatchObject({ state: plan.state })
    const result = repository.commitMigration(plan.legacySnapshot)
    expect(result).toMatchObject({ ok: true, status: 'migrated' })
    expect(repository.read().state).toEqual(plan.state)
    const { routines, completedSessions, progression } = result.state
    expect(routines[0].entries.map(entry => entry.exercise.providerId)).toEqual(['demo-a', 'demo-b'])
    expect(routines[0].entries[0].catalog.instructions).toEqual(['Pause briefly.'])
    expect(routines[0].entries[0].exercise.exerciseId).not.toBe(routines[0].entries[1].exercise.exerciseId)
    expect(completedSessions[0]).toMatchObject({
      routineName: 'Demo Upper', volumeKg: 1440, xpEarned: 60,
      entries: [{
        exercise: { name: 'demo press' },
        observation: { kind: 'legacy-aggregate', setCount: 3, reps: 8, weightKg: 60 },
      }],
    })
    expect(completedSessions[0].entries[0].exercise).not.toHaveProperty('exerciseId')
    expect(completedSessions[0].entries[0].observation).not.toHaveProperty('sets')
    expect(completedSessions[1]).toMatchObject({ volumeKg: 0, entries: [{ observation: { weightKg: 0 } }] })
    expect(progression).toMatchObject({ xp: 220, streak: 7, lastWorkoutDay: '2026-05-31', achievements: [] })
    expect(progression.personalRecords[0]).toMatchObject({
      legacyNameKey: 'demo press', bestWeightKg: 60, bestVolumeKg: 1440,
    })
    expect(progression.rewardClaims).toEqual([{
      id: 'legacy:weekly:2026-W22', questId: 'weekly-training', periodId: '2026-W22',
    }])
    expect(plan.report.issues.some(issue => issue.code === 'unresolved-exercise-identity')).toBe(true)
    expect(repository.readBackup()).toEqual({ ok: true, status: 'saved', raw: values })
    for (const [key, value] of Object.entries(values)) expect(storage.getItem(key)).toBe(value)
    expect(storage.getItem('other')).toBe('unrelated')
    expect(repository.commitMigration(plan.legacySnapshot)).toMatchObject({ ok: true, status: 'already-versioned' })
    expect(repository.read().state.completedSessions).toHaveLength(2)
  })

  it('keeps colliding timestamp IDs as aliases of distinct routine and session IDs', () => {
    const values = legacyValues()
    for (const key of ['workouts', 'completedWorkouts']) {
      const rows = JSON.parse(values[key])
      rows[1].id = rows[0].id
      values[key] = JSON.stringify(rows)
    }
    const plan = createPersistence(memoryStorage(values)).planMigration()
    expect(plan.status).toBe('recoverable')
    for (const rows of [plan.state.routines, plan.state.completedSessions]) {
      expect(rows[1].legacyId).toBe(rows[0].legacyId)
      expect(rows[1].id).not.toBe(rows[0].id)
    }
  })

  it('requires explicit recovery review and keeps raw malformed and inconsistent records', () => {
    const values = legacyValues()
    const workouts = JSON.parse(values.completedWorkouts)
    workouts[0].loggedExercises.push({ name: 'broken', sets: 2, reps: -1, weight: 10 })
    workouts[0].totalVolume = 1500
    workouts.push({ workoutName: 'Unrecoverable date', date: 'bad date' })
    values.completedWorkouts = JSON.stringify(workouts)
    values.workouts = '{broken'
    values.personalRecords = '[]'
    values.xp = '-9'
    values['weeklyClaim-2026-W23'] = 'false'
    const storage = memoryStorage(values)
    const repository = createPersistence(storage)
    const plan = repository.planMigration()
    expect(plan).toMatchObject({ ok: true, status: 'recoverable' })
    expect(plan.report.issues.map(issue => issue.code)).toEqual(expect.arrayContaining([
      'invalid-json', 'invalid-structure', 'invalid-aggregate', 'invalid-session', 'invalid-claim',
      'volume-mismatch', 'invalid-counter',
    ]))
    expect(repository.commitMigration(plan.legacySnapshot).code).toBe('recovery-review-required')
    expect(storage.getItem(STATE_KEY)).toBeNull()
    expect(storage.getItem(BACKUP_KEY)).toBeNull()
    expect(repository.commitMigration(plan.legacySnapshot, { acceptRecovery: true }).status).toBe('migrated')
    const { state } = repository.read()
    expect(state.completedSessions).toHaveLength(2)
    expect(state.completedSessions[0]).toMatchObject({ volumeKg: 1440, legacyReportedVolumeKg: 1500 })
    expect(state.progression).toMatchObject({ xp: 0, rewardClaims: [{ periodId: '2026-W22' }] })
    expect(repository.readBackup().raw).toEqual(values)
  })

  it('retains older session summaries and leaves missing facts unset', () => {
    const data = {
      completedWorkouts: JSON.stringify([{
        workoutName: 'Saved summary', exercisesCompleted: 1, totalVolume: 180, date: '2026-06-01T00:00:00.000Z',
      }]),
    }
    const plan = createPersistence(memoryStorage(data)).planMigration()
    expect(plan.state.completedSessions[0]).toEqual({
      id: 'legacy:session:0', source: 'legacy', routineName: 'Saved summary',
      completedAt: '2026-06-01T00:00:00.000Z', exercisesCompleted: 1, volumeKg: 180, entries: [],
    })
  })

  it('does not write candidate state when backup writes fail or are not retained', () => {
    for (const mode of ['throw', 'drop']) {
      const values = legacyValues()
      const storage = memoryStorage(values)
      const setItem = vi.spyOn(storage, 'setItem').mockImplementation(() => {
        if (mode === 'throw') throw new DOMException('synthetic limit', 'QuotaExceededError')
      })
      const repository = createPersistence(storage)
      const plan = repository.planMigration()
      expect(repository.commitMigration(plan.legacySnapshot)).toMatchObject({ ok: false, code: 'backup-failed' })
      expect(setItem.mock.calls.map(([key]) => key)).toEqual([BACKUP_KEY])
      expect(storage.getItem(STATE_KEY)).toBeNull()
      expect(storage.getItem('workouts')).toBe(values.workouts)
    }
  })

  it('retains a verified backup after the state write fails and permits an identical retry', () => {
    const values = legacyValues()
    const storage = memoryStorage(values)
    const originalSet = storage.setItem
    const write = vi.spyOn(storage, 'setItem').mockImplementation((key, raw) => {
      if (key === STATE_KEY) throw new Error('synthetic write fault')
      originalSet(key, raw)
    })
    const repository = createPersistence(storage)
    const plan = repository.planMigration()
    expect(repository.commitMigration(plan.legacySnapshot)).toMatchObject({ ok: false, code: 'write-failed' })
    expect(repository.readBackup().raw).toEqual(values)
    expect(repository.read().status).toBe('missing')
    write.mockRestore()
    expect(repository.commitMigration(plan.legacySnapshot).status).toBe('migrated')
    expect(repository.read().state.completedSessions).toHaveLength(2)
  })

  it('refuses stale previews and conflicting or corrupt backups', () => {
    const storage = memoryStorage(legacyValues())
    const repository = createPersistence(storage)
    const preview = repository.planMigration()
    storage.setItem('xp', '221')
    expect(repository.commitMigration(preview.legacySnapshot).code).toBe('legacy-changed')
    const revised = repository.planMigration()
    const conflicting = JSON.stringify({ version: 1, raw: preview.legacySnapshot })
    storage.setItem(BACKUP_KEY, conflicting)
    expect(repository.commitMigration(revised.legacySnapshot).code).toBe('backup-conflict')
    expect(storage.getItem(BACKUP_KEY)).toBe(conflicting)
    storage.setItem(BACKUP_KEY, '?')
    expect(repository.readBackup().code).toBe('invalid-backup')
    expect(repository.commitMigration(revised.legacySnapshot)).toMatchObject({ code: 'backup-failed', reason: 'invalid-backup' })
    expect(storage.getItem(STATE_KEY)).toBeNull()
    expect(storage.getItem(BACKUP_KEY)).toBe('?')
  })
})
