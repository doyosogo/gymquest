import { describe, expect, it, vi } from 'vitest'
import { STATE_KEY, BACKUP_KEY, emptyState, validateState } from '../src/persistence/model.js'
import { createPersistence } from '../src/persistence/repository.js'
import { legacyValues, memoryStorage } from './fixtures/legacyStorage.js'

describe('versioned storage', () => {
  it('distinguishes missing, stored empty and unavailable storage', () => {
    expect(createPersistence().read()).toEqual({ ok: false, code: 'storage-unavailable' })
    const repository = createPersistence(memoryStorage())
    expect(repository.read()).toEqual({ ok: true, status: 'missing', revision: null })
    expect(repository.planMigration()).toMatchObject({ ok: true, status: 'missing' })
    expect(repository.write(emptyState(), null)).toMatchObject({ ok: true, status: 'saved' })
    expect(repository.read()).toMatchObject({ status: 'saved', state: emptyState() })
  })

  it.each([
    ['{', 'invalid-json'],
    ['', 'invalid-json'],
    ['[]', 'invalid-state'],
    [JSON.stringify({ ...emptyState(), completedSessions: {} }), 'invalid-state'],
    [JSON.stringify({ schemaVersion: 2 }), 'unsupported-version'],
  ])('reports existing bad or unsupported state without replacing it (%s)', (raw, code) => {
    const storage = memoryStorage({ [STATE_KEY]: raw, ...legacyValues() })
    const repository = createPersistence(storage)
    expect(repository.read()).toMatchObject({ ok: false, code })
    expect(repository.write(emptyState(), null)).toMatchObject({ ok: false, code })
    expect(repository.commitMigration({})).toMatchObject({ ok: false, code })
    expect(storage.getItem(STATE_KEY)).toBe(raw)
    expect(storage.getItem(BACKUP_KEY)).toBeNull()
  })

  it('blocks a downgrade when a newer versioned key is present', () => {
    const futureKey = 'gymquest:state:v2'
    const storage = memoryStorage({ ...legacyValues(), [futureKey]: '{"schemaVersion":2}' })
    const repository = createPersistence(storage)
    expect(repository.planMigration()).toEqual({ ok: false, code: 'unsupported-version', version: 2 })
    expect(repository.write(emptyState(), null)).toMatchObject({ code: 'unsupported-version' })
    expect(storage.getItem(STATE_KEY)).toBeNull()
    expect(storage.getItem(futureKey)).toBe('{"schemaVersion":2}')
  })

  it('returns read and legacy enumeration failures without echoing exception text', () => {
    const repository = createPersistence({
      get length() { throw new Error('private context') },
      getItem() { throw new Error('private context') },
    })
    expect(repository.read()).toEqual({ ok: false, code: 'read-failed' })
    expect(repository.inspectLegacy()).toEqual({ ok: false, code: 'legacy-read-failed' })
  })

  it('preserves the last state on failed writes, stale revisions and non-serialisable data', () => {
    const storage = memoryStorage()
    const repository = createPersistence(storage)
    const first = repository.write(emptyState(), null)
    const next = emptyState()
    next.progression.xp = 100
    const write = vi.spyOn(storage, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('synthetic limit', 'QuotaExceededError')
    })
    expect(repository.write(next, first.revision)).toEqual({
      ok: false, code: 'write-failed', reason: 'quota-exceeded',
    })
    expect(repository.read().state.progression.xp).toBe(0)

    const rejected = { ...next, metadata: 1n }
    expect(repository.write(rejected, first.revision)).toMatchObject({ ok: false, code: 'serialisation-failed' })
    rejected.metadata = rejected
    expect(repository.write(rejected, first.revision)).toMatchObject({ ok: false, code: 'serialisation-failed' })
    expect(repository.write(next, first.revision)).toMatchObject({ ok: true })
    expect(repository.write(emptyState(), first.revision)).toMatchObject({ ok: false, code: 'state-changed' })
    expect(repository.read().state.progression.xp).toBe(100)
    expect(write).toHaveBeenCalledTimes(2)
  })

  it('validates optional progression fields and rejects duplicate claim periods and achievement IDs', () => {
    const state = emptyState()
    state.progression.rewardClaims.push({ id: 'claim-1', questId: 'weekly-training', periodId: '2026-W22' })
    state.progression.achievements.push({ id: 'first-quest', unlockedAt: '2026-05-31T10:00:00.000Z' })
    expect(validateState(state)).toEqual({ ok: true })
    state.progression.rewardClaims.push({ ...state.progression.rewardClaims[0], id: 'claim-2' })
    state.progression.achievements.push({ ...state.progression.achievements[0] })
    expect(validateState(state)).toMatchObject({
      code: 'invalid-state', issues: ['progression.achievements', 'progression.rewardClaims'],
    })
    state.progression.achievements = [{ id: 'a', unlockedAt: '2026-02-30T00:00:00.000Z' }]
    expect(validateState(state).issues).toContain('progression.achievements')
  })

  it('requires migration before initialising over legacy data', () => {
    const storage = memoryStorage({ xp: '220' })
    expect(createPersistence(storage).write(emptyState(), null)).toMatchObject({ ok: false, code: 'migration-required' })
    expect(storage.getItem('xp')).toBe('220')
    expect(storage.getItem(STATE_KEY)).toBeNull()
  })
})
