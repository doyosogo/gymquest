import {
  emptyState, isObject, isText, isCount, isAmount, isInstant, isDay,
  routineIsValid, sessionIsValid, recordIsValid, observationMetrics, validateState,
} from './model.js'

export const LEGACY_KEYS = [
  'workouts', 'completedWorkouts', 'personalRecords', 'xp', 'streak', 'lastWorkoutDate',
]

const WEEKLY_KEY = /^weeklyClaim-(\d{4}-W(?:[1-9]|[1-4]\d|5[0-4]))$/
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function inspectLegacy(storage) {
  try {
    const keys = new Set(LEGACY_KEYS)
    const count = storage.length
    if (!isCount(count) || typeof storage.key !== 'function') return { ok: false, code: 'legacy-read-failed' }
    for (let index = 0; index < count; index++) {
      const key = storage.key(index)
      if (typeof key === 'string' && key.startsWith('weeklyClaim-')) keys.add(key)
    }
    const raw = Object.fromEntries([...keys].sort().map(key => [key, storage.getItem(key)]))
    return { ok: true, status: Object.values(raw).some(value => value !== null) ? 'available' : 'missing', raw }
  } catch {
    return { ok: false, code: storage ? 'legacy-read-failed' : 'storage-unavailable' }
  }
}

export function isLegacySnapshot(raw) {
  return isObject(raw) && LEGACY_KEYS.every(key => Object.hasOwn(raw, key)) &&
    Object.entries(raw).every(([key, value]) => (LEGACY_KEYS.includes(key) || key.startsWith('weeklyClaim-')) &&
      (value === null || typeof value === 'string'))
}

function readJson(raw, key, accepts, fallback, note) {
  if (raw[key] === null) return fallback
  let value
  try {
    value = JSON.parse(raw[key])
  } catch {
    note(key, 'invalid-json')
    return fallback
  }
  if (accepts(value)) return value
  note(key, 'invalid-structure')
  return fallback
}

function readCounter(value, key, note) {
  if (value === null) return 0
  if (/^\d+$/.test(value) && isCount(Number(value))) return Number(value)
  note(key, 'invalid-counter')
  return 0
}

function readLegacyDay(value, note) {
  if (value === null) return undefined
  const match = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) ([A-Z][a-z]{2}) (\d{2}) (\d{4})$/.exec(value)
  if (match && MONTHS.includes(match[2])) {
    const month = String(MONTHS.indexOf(match[2]) + 1).padStart(2, '0')
    const day = `${match[4]}-${month}-${match[3]}`
    if (isDay(day) && new Date(day).toUTCString().startsWith(match[1])) return day
  }
  note('lastWorkoutDate', 'invalid-local-date')
  return undefined
}

function legacyAlias(value, path, note) {
  if (isText(value) || isCount(value)) return { legacyId: value }
  note(path, value === undefined ? 'missing-legacy-id' : 'invalid-legacy-id')
  return {}
}

function snapshotExercise(exercise) {
  const snapshot = { name: exercise.name }
  if (isText(exercise.target)) snapshot.target = exercise.target
  if (isText(exercise.equipment)) snapshot.equipment = exercise.equipment
  return snapshot
}

function migrateRoutine(row, index, note) {
  const path = `workouts[${index}]`
  if (!isObject(row) || !isText(row.name) || !Array.isArray(row.exercises)) {
    note(path, 'invalid-routine')
    return null
  }

  const id = `legacy:routine:${index}`
  const entries = row.exercises.flatMap((exercise, position) => {
    const entryPath = `${path}.exercises[${position}]`
    if (!isObject(exercise) || !isText(exercise.name)) {
      note(entryPath, 'invalid-exercise')
      return []
    }

    const snapshot = snapshotExercise(exercise)
    if (isText(exercise.id) || isCount(exercise.id)) {
      snapshot.providerId = String(exercise.id)
      // Hex code points keep arbitrary provider IDs distinct and valid as internal identifiers.
      snapshot.exerciseId = 'exercisedb:' + Array.from(snapshot.providerId, character =>
        character.codePointAt(0).toString(16)).join('.')
    } else {
      note(entryPath, 'unresolved-exercise-identity', 'info')
    }

    return [{ id: `${id}:entry:${position}`, exercise: snapshot, catalog: exercise }]
  })

  const routine = { id, name: row.name, ...legacyAlias(row.id, `${path}.id`, note), entries }
  if (routineIsValid(routine)) return routine
  note(path, 'invalid-routine')
  return null
}

function migrateSession(row, index, note) {
  const path = `completedWorkouts[${index}]`
  if (!isObject(row) || !isText(row.workoutName) || !isInstant(row.date)) {
    note(path, 'invalid-session')
    return null
  }

  const id = `legacy:session:${index}`
  const list = Array.isArray(row.loggedExercises) ? row.loggedExercises : []
  if (row.loggedExercises !== undefined && !Array.isArray(row.loggedExercises)) {
    note(`${path}.loggedExercises`, 'invalid-structure')
  }
  const entries = list.flatMap((exercise, position) => {
    const entryPath = `${path}.loggedExercises[${position}]`
    if (!isObject(exercise) || !isText(exercise.name)) {
      note(entryPath, 'invalid-exercise')
      return []
    }
    const observation = {
      kind: 'legacy-aggregate', setCount: exercise.sets, reps: exercise.reps, weightKg: exercise.weight,
    }
    const { volumeKg } = observationMetrics(observation)
    if (!isCount(exercise.sets) || exercise.sets === 0 || !isCount(exercise.reps) || exercise.reps === 0 ||
        !isAmount(exercise.weight) || !isAmount(volumeKg)) {
      note(entryPath, 'invalid-aggregate')
      return []
    }
    if (exercise.volume !== undefined && exercise.volume !== volumeKg) {
      note(`${entryPath}.volume`, 'volume-mismatch')
    }
    // The live logger discarded the provider ID, even when a matching routine exists.
    note(entryPath, 'unresolved-exercise-identity', 'info')
    return [{ id: `${id}:entry:${position}`, exercise: snapshotExercise(exercise), observation }]
  })

  const session = {
    id, source: 'legacy', routineName: row.workoutName,
    ...legacyAlias(row.id, `${path}.id`, note), completedAt: row.date, entries,
  }
  for (const key of ['exercisesCompleted', 'totalExercises', 'xpEarned']) {
    if (isCount(row[key])) session[key] = row[key]
    else if (row[key] !== undefined) note(`${path}.${key}`, 'invalid-counter')
  }
  if (session.exercisesCompleted > session.totalExercises) {
    note(path, 'inconsistent-exercise-counts')
    delete session.exercisesCompleted
    delete session.totalExercises
  }
  if (Array.isArray(row.loggedExercises) && session.exercisesCompleted !== undefined &&
      row.loggedExercises.length !== session.exercisesCompleted) {
    note(path, 'exercise-count-mismatch')
  }
  if (entries.length) {
    session.volumeKg = entries.reduce((sum, entry) => sum + observationMetrics(entry.observation).volumeKg, 0)
  } else if (isAmount(row.totalVolume) && row.loggedExercises === undefined) {
    session.volumeKg = row.totalVolume
  }
  if (row.totalVolume !== undefined && row.totalVolume !== session.volumeKg) {
    note(`${path}.totalVolume`, 'volume-mismatch')
    if (isAmount(row.totalVolume)) session.legacyReportedVolumeKg = row.totalVolume
  }
  if (sessionIsValid(session)) return session
  note(path, 'invalid-session')
  return null
}

function migrateRecords(records, note) {
  return Object.entries(records).flatMap(([nameKey, value], index) => {
    const path = `personalRecords[${index}]`
    if (!isObject(value)) {
      note(path, 'invalid-record')
      return []
    }
    const record = {
      id: `legacy:pr:${index}`,
      legacyNameKey: nameKey,
      exercise: snapshotExercise(value),
      bestWeightKg: value.bestWeight,
      bestVolumeKg: value.bestVolume,
    }
    if (isInstant(value.updatedAt)) record.updatedAt = value.updatedAt
    else if (value.updatedAt !== undefined) note(`${path}.updatedAt`, 'invalid-timestamp')
    if (!recordIsValid(record)) {
      note(path, 'invalid-record')
      return []
    }
    note(path, 'unresolved-exercise-identity', 'info')
    return [record]
  })
}

function reportDuplicateAliases(rows, path, note) {
  const seen = new Set()
  for (const row of rows) {
    if (row.legacyId === undefined) continue
    if (seen.has(row.legacyId)) note(path, 'duplicate-legacy-id')
    seen.add(row.legacyId)
  }
}

export function prepareMigration(raw) {
  if (!isLegacySnapshot(raw)) return { ok: false, code: 'invalid-legacy-snapshot' }
  const issues = []
  const note = (path, code, severity = 'warning') => issues.push({ path, code, severity })
  const state = emptyState()
  state.routines = readJson(raw, 'workouts', Array.isArray, [], note)
    .map((row, index) => migrateRoutine(row, index, note)).filter(Boolean)
  state.completedSessions = readJson(raw, 'completedWorkouts', Array.isArray, [], note)
    .map((row, index) => migrateSession(row, index, note)).filter(Boolean)
  reportDuplicateAliases(state.routines, 'workouts', note)
  reportDuplicateAliases(state.completedSessions, 'completedWorkouts', note)

  const progression = state.progression
  progression.personalRecords = migrateRecords(readJson(raw, 'personalRecords', isObject, {}, note), note)
  progression.xp = readCounter(raw.xp, 'xp', note)
  progression.streak = readCounter(raw.streak, 'streak', note)
  const day = readLegacyDay(raw.lastWorkoutDate, note)
  if (day !== undefined) progression.lastWorkoutDay = day
  for (const key of Object.keys(raw).sort()) {
    const value = raw[key]
    if (!key.startsWith('weeklyClaim-') || value === null) continue
    const match = WEEKLY_KEY.exec(key)
    if (match && value === 'true') {
      progression.rewardClaims.push({ id: `legacy:weekly:${match[1]}`, questId: 'weekly-training', periodId: match[1] })
    } else {
      note('weeklyClaim-*', 'invalid-claim')
    }
  }

  const validated = validateState(state)
  if (!validated.ok) return { ...validated, report: { issues } }
  return {
    ok: true,
    status: issues.some(issue => issue.severity === 'warning') ? 'recoverable' : 'ready',
    state,
    report: {
      issues,
      imported: {
        routines: state.routines.length,
        completedSessions: state.completedSessions.length,
        personalRecords: progression.personalRecords.length,
        rewardClaims: progression.rewardClaims.length,
      },
    },
  }
}
