import { STATE_KEY, BACKUP_KEY, SCHEMA_VERSION, isObject, validateState } from './model.js'
import { inspectLegacy, isLegacySnapshot, prepareMigration } from './migration.js'

function readRaw(storage, key) {
  if (!storage) return { ok: false, code: 'storage-unavailable' }
  try {
    return { ok: true, raw: storage.getItem(key) }
  } catch {
    return { ok: false, code: 'read-failed' }
  }
}

function writeRaw(storage, key, raw) {
  try {
    storage.setItem(key, raw)
    return { ok: true }
  } catch (error) {
    const reason = error?.name === 'QuotaExceededError' ? 'quota-exceeded' : 'storage-error'
    return { ok: false, code: 'write-failed', reason }
  }
}

function encodeState(state) {
  try {
    const validation = validateState(state)
    if (!validation.ok) return validation
    const raw = JSON.stringify(state, (_, value) => {
      if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
          Number.isFinite(value) || isObject(value) || Array.isArray(value)) return value
      throw new TypeError('Persisted data must be JSON-compatible')
    })
    const roundTrip = validateState(JSON.parse(raw))
    return roundTrip.ok ? { ok: true, raw } : roundTrip
  } catch {
    return { ok: false, code: 'serialisation-failed' }
  }
}

function sameSnapshot(left, right) {
  return Object.keys(left).length === Object.keys(right).length &&
    Object.keys(left).every(key => Object.hasOwn(right, key) && left[key] === right[key])
}

export function createPersistence(storage) {
  function saveState(raw) {
    const saved = writeRaw(storage, STATE_KEY, raw)
    if (!saved.ok) return saved
    const confirmed = readRaw(storage, STATE_KEY)
    if (!confirmed.ok || confirmed.raw !== raw) return { ok: false, code: 'write-unverified' }
    return { ok: true, status: 'saved', state: JSON.parse(raw), revision: raw }
  }

  function read() {
    const result = readRaw(storage, STATE_KEY)
    if (!result.ok) return result
    try {
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index)
        const version = Number(/^gymquest:state:v(\d+)$/.exec(key)?.[1])
        if (version > SCHEMA_VERSION) return { ok: false, code: 'unsupported-version', version }
      }
    } catch {
      return { ok: false, code: 'read-failed' }
    }
    if (result.raw === null) return { ok: true, status: 'missing', revision: null }
    let state
    try {
      state = JSON.parse(result.raw)
    } catch {
      return { ok: false, code: 'invalid-json' }
    }
    const validation = validateState(state)
    if (!validation.ok) return validation
    return { ok: true, status: 'saved', state, revision: result.raw }
  }

  function write(state, expectedRevision) {
    const encoded = encodeState(state)
    if (!encoded.ok) return encoded
    const current = read()
    if (!current.ok) return current
    if (current.revision !== expectedRevision) return { ok: false, code: 'state-changed' }
    if (current.status === 'missing') {
      const legacy = inspectLegacy(storage)
      if (!legacy.ok) return legacy
      if (legacy.status === 'available') return { ok: false, code: 'migration-required' }
    }

    return saveState(encoded.raw)
  }

  function readBackup() {
    const result = readRaw(storage, BACKUP_KEY)
    if (!result.ok) return result
    if (result.raw === null) return { ok: true, status: 'missing' }
    try {
      const backup = JSON.parse(result.raw)
      if (isObject(backup) && backup.version === 1 && isLegacySnapshot(backup.raw)) {
        return { ok: true, status: 'saved', raw: backup.raw }
      }
    } catch {
      // Leave unreadable backup contents available for manual recovery.
    }
    return { ok: false, code: 'invalid-backup' }
  }

  function planMigration() {
    const current = read()
    if (!current.ok) return current
    if (current.status === 'saved') return { ok: true, status: 'already-versioned', state: current.state }
    const legacy = inspectLegacy(storage)
    if (!legacy.ok || legacy.status === 'missing') return legacy
    const plan = prepareMigration(legacy.raw)
    return plan.ok ? { ...plan, legacySnapshot: legacy.raw } : plan
  }

  function commitMigration(expectedLegacySnapshot, { acceptRecovery = false } = {}) {
    const plan = planMigration()
    if (!plan.ok || !plan.legacySnapshot) return plan
    if (!isLegacySnapshot(expectedLegacySnapshot) || !sameSnapshot(plan.legacySnapshot, expectedLegacySnapshot)) {
      return { ok: false, code: 'legacy-changed' }
    }
    if (plan.status === 'recoverable' && !acceptRecovery) {
      return { ok: false, code: 'recovery-review-required', report: plan.report }
    }
    const candidate = encodeState(plan.state)
    if (!candidate.ok) return candidate

    const backup = readBackup()
    if (!backup.ok) return { ok: false, code: 'backup-failed', reason: backup.code }
    if (backup.status === 'saved') {
      if (!sameSnapshot(backup.raw, plan.legacySnapshot)) return { ok: false, code: 'backup-conflict' }
    } else {
      const backupResult = writeRaw(storage, BACKUP_KEY, JSON.stringify({ version: 1, raw: plan.legacySnapshot }))
      if (!backupResult.ok) return { ok: false, code: 'backup-failed', reason: backupResult.reason }
    }

    const verified = readBackup()
    if (!verified.ok || verified.status !== 'saved' || !sameSnapshot(verified.raw, plan.legacySnapshot)) {
      return { ok: false, code: 'backup-failed', reason: 'verification-failed' }
    }
    const current = read()
    if (!current.ok) return current
    if (current.status !== 'missing') return { ok: false, code: 'state-changed' }
    const legacy = inspectLegacy(storage)
    if (!legacy.ok) return legacy
    if (!sameSnapshot(legacy.raw, plan.legacySnapshot)) return { ok: false, code: 'legacy-changed' }

    const saved = saveState(candidate.raw)
    if (!saved.ok) return saved
    return { ok: true, status: 'migrated', state: plan.state, report: plan.report }
  }

  return { read, write, inspectLegacy: () => inspectLegacy(storage), planMigration, commitMigration, readBackup }
}
