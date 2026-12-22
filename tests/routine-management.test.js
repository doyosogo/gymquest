import { describe, expect, it, vi } from 'vitest'
import { createAppStore } from '../src/persistence/appStore.js'
import { moveRoutineEntry, prepareRoutineChange, routineEntry } from '../src/persistence/appOperations.js'
import { emptyState, STATE_KEY, validateState } from '../src/persistence/model.js'
import { memoryStorage } from './fixtures/legacyStorage.js'

const provider = { id: 'provider-row', name: 'Cable row', instructions: ['Pull towards the rib cage.'] }
const press = { id: 'local:barbell-bench-press', name: 'Barbell bench press' }
const entries = [
  { ...routineEntry(provider, 'entry:row'), prescription: { setCount: 3, reps: 10, weightKg: 45.5 } },
  { ...routineEntry(press, 'entry:press'), prescription: { weightKg: 0 } },
]
const input = { id: 'test:routine', name: 'Upper Body A', entries }
const seeded = () => prepareRoutineChange(emptyState(), input).state
const view = store => store.getSnapshot()
const save = (store, input) => store.changeRoutine(view(store).revision, input)

describe('routine management', () => {
  it('validates required content, allows same names and accepts legacy templates without targets', () => {
    expect(prepareRoutineChange(emptyState(), { ...input, name: ' ' })).toMatchObject({ code: 'invalid-routine' })
    expect(prepareRoutineChange(emptyState(), { ...input, entries: [] })).toMatchObject({ code: 'invalid-routine' })
    const result = prepareRoutineChange(seeded(), { ...input, id: 'legacy', entries: [routineEntry(provider, 'legacy:row')] })
    expect(validateState(result.state).ok).toBe(true)
    expect(result.state.routines.map(routine => routine.name)).toEqual(['Upper Body A', 'Upper Body A'])
    expect(result.state.routines[1].entries[0].prescription).toBeUndefined()
  })

  it('validates whole positive sets and reps, and distinguishes zero, decimal and absent load', () => {
    for (const prescription of [{ setCount: 0 }, { setCount: 2.5 }, { reps: -1 }, { reps: '10' },
      { weightKg: -0.5 }, { weightKg: Infinity }, { weightKg: null }]) {
      expect(prepareRoutineChange(emptyState(), { ...input, entries: [{ ...entries[0], prescription }] }).ok).toBe(false)
    }
    const [row, bench] = seeded().routines[0].entries
    expect(row.prescription).toEqual({ setCount: 3, reps: 10, weightKg: 45.5 })
    expect(bench.prescription).toEqual({ weightKg: 0 })
    expect(prepareRoutineChange(emptyState(), { ...input, entries: [{ ...entries[0], prescription: { reps: 8 } }] }).ok).toBe(true)
  })

  it('reorders whole instances and safely handles list boundaries', () => {
    const moved = moveRoutineEntry(entries, 1, -1)
    expect(moved).toEqual([entries[1], entries[0]])
    expect(moveRoutineEntry(moved, 0, 1)).toEqual(entries)
    expect(moveRoutineEntry(entries, 0, -1)).toBe(entries)
    expect(moveRoutineEntry(entries, 1, 1)).toBe(entries)
  })

  it('preserves workout snapshots and progression through editing, duplication and deletion', async () => {
    const storage = memoryStorage()
    const store = createAppStore({ storage })
    await store.start()
    expect((await save(store, input)).ok).toBe(true)
    expect((await store.completeWorkout(view(store).revision, { id: 'session:1', routineId: input.id, logs: {
      [entries[0].id]: { sets: '2', reps: '8', weight: '25' },
    } })).ok).toBe(true)
    const before = structuredClone(view(store).state)
    const base = view(store).state.routines[0]
    const added = routineEntry(press, 'entry:another-press')
    expect((await save(store, { ...input, base, name: 'Upper Body B', entries: [entries[1], added, entries[0]] })).ok).toBe(true)
    const original = view(store).state.routines[0]
    expect(original.id).toBe(base.id)
    expect(original.entries.map(entry => entry.id)).toEqual(['entry:press', 'entry:another-press', 'entry:row'])
    expect(original.entries[2].catalog).toEqual(provider)
    expect((await save(store, { action: 'duplicate', id: 'copy', base: original })).ok).toBe(true)
    const copy = view(store).state.routines[1]
    expect(copy.name).toBe('Upper Body B (copy)')
    expect(copy.entries.map(entry => entry.exercise)).toEqual(original.entries.map(entry => entry.exercise))
    expect(copy.entries[2].prescription).toEqual(entries[0].prescription)
    expect(copy.entries[2].id).not.toBe(original.entries[2].id)
    expect((await save(store, { id: copy.id, base: copy, name: copy.name, entries: copy.entries.slice(0, 1) })).ok).toBe(true)
    expect(view(store).state.routines[0]).toEqual(original)
    expect((await save(store, { action: 'delete', id: original.id, base: original })).ok).toBe(true)
    const refreshed = createAppStore({ storage })
    await refreshed.start()
    expect(view(refreshed).state.routines.map(routine => routine.id)).toEqual(['copy'])
    expect(view(refreshed).state.completedSessions).toEqual(before.completedSessions)
    expect(view(refreshed).state.completedSessions[0].volumeKg).toBe(400)
    expect(view(refreshed).state.progression).toEqual(before.progression)
  })

  it('rejects stale revisions and stale templates after cross-tab refresh, and preserves failed writes', async () => {
    const storage = memoryStorage()
    const first = createAppStore({ storage })
    const second = createAppStore({ storage })
    await first.start()
    await save(first, input)
    await second.start()
    const { revision, state } = view(first)
    const base = state.routines[0]
    await save(second, { ...input, base, name: 'Second tab' })
    const local = { ...input, base, name: 'First tab' }
    expect((await first.changeRoutine(revision, local)).code).toBe('state-changed')
    expect((await save(first, local)).code).toBe('routine-changed')
    const updated = view(first).state.routines[0]
    const raw = storage.getItem(STATE_KEY)
    const write = vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('Synthetic failure') })
    expect((await save(first, { ...local, base: updated })).code).toBe('write-failed')
    expect((await save(first, { action: 'delete', id: updated.id, base: updated })).code).toBe('write-failed')
    expect(storage.getItem(STATE_KEY)).toBe(raw)
    expect(view(first).state.routines[0].name).toBe('Second tab')
    write.mockRestore()
  })
})
