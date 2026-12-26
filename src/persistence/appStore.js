import { redactRecoveryValue } from '../utils/recoveryPrivacy.js'
import { BACKUP_KEY, emptyState } from './model.js'
import { LEGACY_KEYS } from './migration.js'
import { createPersistence } from './repository.js'
import { prepareAggregateWorkout, prepareRoutine, prepareRoutineChange } from './appOperations.js'
import { prepareActiveWorkout } from './activeWorkout.js'
import { prepareWeeklyClaim } from '../utils/questUtils.js'

const LOCK_NAME = 'gymquest:persistence'
const fail = code => ({ ok: false, code })

export function createAppStore({ storage, locks, now = () => new Date() } = {}) {
  const repository = createPersistence(storage)
  const listeners = new Set()
  let view = { phase: 'loading', coordinated: Boolean(locks?.request) }
  let startup
  let openedVersionedState = false

  function publish(next) {
    view = { coordinated: view.coordinated, ...next }
    listeners.forEach(listener => listener())
  }

  function showSaved(saved, notice = view.notice) {
    openedVersionedState = true
    publish({ phase: 'ready', state: saved.state, revision: saved.revision, notice })
  }

  async function exclusive(operation) {
    try {
      return locks?.request ? await locks.request(LOCK_NAME, { mode: 'exclusive' }, operation) : operation()
    } catch {
      return fail('coordination-failed')
    }
  }

  function load(allowInitialise, notice) {
    let current = repository.read()
    if (current.ok && current.status === 'missing') {
      if (openedVersionedState) {
        current = fail('state-missing')
      } else {
        const plan = repository.planMigration()
        if (plan.ok && plan.legacySnapshot) {
          publish({ phase: 'migration', plan, notice })
          return plan
        }
        if (plan.ok && plan.status === 'missing') {
          const backup = repository.readBackup()
          if (!backup.ok || backup.status === 'saved') current = fail('state-missing')
          else if (allowInitialise) current = repository.write(emptyState(), null)
          else current = fail('state-missing')
        } else {
          current = plan.ok ? repository.read() : plan
        }
      }
    }
    if (current.ok && current.status === 'saved') showSaved(current, notice)
    else publish({ phase: 'recovery', code: current.code ?? 'state-missing' })
    return current
  }

  async function reload() {
    const result = await exclusive(() => load(true))
    if (result.code === 'coordination-failed') publish({ phase: 'recovery', code: result.code })
    return result
  }

  function confirmMigration(preview, acceptRecovery) {
    return exclusive(() => {
      const result = repository.commitMigration(preview, { acceptRecovery })
      if (result.ok && ['migrated', 'already-versioned'].includes(result.status)) {
        return load(false, result.status === 'already-versioned' ? 'tab-updated' : undefined)
      }
      if (['legacy-changed', 'state-changed'].includes(result.code) || result.status === 'missing') {
        load(false, 'legacy-changed')
        return fail('legacy-changed')
      }
      if (['unsupported-version', 'invalid-json', 'invalid-state'].includes(result.code)) load(false)
      return result
    })
  }

  function mutate(revision, prepare, { verifyUncertain = false, reconcileStale } = {}) {
    return exclusive(() => {
      const current = repository.read()
      if (!current.ok || current.status !== 'saved') {
        load(false)
        return current.ok ? fail('state-missing') : current
      }
      if (current.revision !== revision) {
        const resolved = reconcileStale?.(current.state, now())
        showSaved(current, resolved ? null : 'tab-conflict')
        return resolved ?? fail('state-changed')
      }
      const result = prepare(current.state, now())
      if (!result.ok) return result
      let saved = repository.write(result.state, current.revision)
      if (verifyUncertain && saved.code === 'write-unverified') {
        const verified = repository.read()
        if (verified.ok && verified.status === 'saved' && verified.revision === JSON.stringify(result.state)) saved = verified
      }
      if (!saved.ok) {
        if (saved.code === 'state-changed') load(false, 'tab-conflict')
        if (saved.code === 'unsupported-version') load(false)
        return saved
      }
      showSaved(saved, view.notice === 'legacy-changed' ? view.notice : null)
      return { ...result, state: saved.state }
    })
  }

  function onStorage(key) {
    const stateKey = key === null || /^gymquest:state:v\d+$/.test(key)
    if (stateKey) {
      load(false, 'tab-updated')
    } else if (LEGACY_KEYS.includes(key) || key.startsWith('weeklyClaim-')) {
      // Keep the reviewed preview. Confirmation must detect a stale legacy snapshot.
      if (view.phase === 'migration' || view.phase === 'ready') publish({ ...view, notice: 'legacy-changed' })
    }
  }

  function exportBackup() {
    const keys = Object.create(null)
    let partial = false
    let redacted = false
    try {
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index)
        if (LEGACY_KEYS.includes(key) || key === BACKUP_KEY ||
            /^gymquest:state:v\d+$/.test(key) || key?.startsWith('weeklyClaim-')) {
          try {
            const raw = storage.getItem(key)
            if (typeof raw === 'string') {
              keys[key] = redactRecoveryValue(raw)
              redacted ||= keys[key] !== raw
            }
          } catch {
            partial = true
          }
        }
      }
    } catch {
      partial = true
    }
    if (!Object.keys(keys).length) return fail(partial ? 'read-failed' : 'no-export-data')
    return {
      ok: true, partial, redacted,
      data: { format: 'gymquest-local-backup', schemaVersion: 1, exportedAt: now().toISOString(), keys },
    }
  }

  return {
    getSnapshot: () => view,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    start: () => startup ??= reload(),
    reload,
    onStorage,
    confirmMigration,
    exportBackup,
    saveRoutine: (revision, input) => mutate(revision, state => prepareRoutine(state, input.id, input.name, input.exercises)),
    changeRoutine: (revision, input) => mutate(revision, state => prepareRoutineChange(state, input)),
    activeWorkout: (revision, input) => mutate(revision, (state, today) => prepareActiveWorkout(state, input, today), { verifyUncertain: true }),
    completeWorkout: (revision, input) => mutate(revision, (state, today) => prepareAggregateWorkout(state, input, today)),
    claimWeekly: (revision, periodId) => mutate(revision, (state, today) => prepareWeeklyClaim(state, periodId, today), {
      verifyUncertain: true,
      reconcileStale(state, today) {
        const result = prepareWeeklyClaim(state, periodId, today)
        return result.code === 'already-claimed' ? result : null
      },
    }),
  }
}
