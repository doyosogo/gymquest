import { restTimerIsValid } from './restTimer.js'

export const SCHEMA_VERSION = 1
export const STATE_KEY = 'gymquest:state:v1'
export const BACKUP_KEY = 'gymquest:legacy-backup:v1'

export function emptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    weightUnit: 'kg',
    routines: [],
    completedSessions: [],
    activeSession: null,
    progression: {
      xp: 0,
      streak: 0,
      achievements: [],
      rewardClaims: [],
      personalRecords: [],
    },
  }
}

export function isObject(value) {
  return value !== null && typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
}

export const isText = value => typeof value === 'string' && value.trim().length > 0
export const isId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(value)
export const isCount = value => Number.isSafeInteger(value) && value >= 0
export const isPositiveCount = value => isCount(value) && value > 0
export const isAmount = value => Number.isFinite(value) && value >= 0

export function isInstant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString() === value
}

export const isDay = value => typeof value === 'string' && isInstant(value + 'T00:00:00.000Z')

export function observationMetrics(observation) {
  if (['legacy-aggregate', 'aggregate'].includes(observation.kind)) {
    return {
      volumeKg: observation.setCount * observation.reps * observation.weightKg,
      maxWeightKg: observation.weightKg,
    }
  }
  return observation.sets.reduce((metrics, set) => {
    if (set.load.kind === 'external') {
      metrics.volumeKg += set.reps * set.load.kg
      metrics.maxWeightKg = Math.max(metrics.maxWeightKg ?? 0, set.load.kg)
    }
    return metrics
  }, { volumeKg: 0, maxWeightKg: null })
}

function exerciseIsValid(exercise) {
  return isObject(exercise) && isText(exercise.name) &&
    (exercise.exerciseId === undefined || isId(exercise.exerciseId)) &&
    (exercise.providerId === undefined || isText(exercise.providerId)) &&
    (exercise.target === undefined || isText(exercise.target)) &&
    (exercise.equipment === undefined || isText(exercise.equipment))
}

function setIsValid(set) {
  return isObject(set) && isId(set.id) && isPositiveCount(set.reps) &&
    (set.loggedAt === undefined || isInstant(set.loggedAt)) && isObject(set.load) &&
    (set.load.kind === 'external'
      ? isAmount(set.load.kg)
      : ['bodyweight', 'unknown'].includes(set.load.kind) && set.load.kg === undefined)
}

function uniqueRows(rows, isValid, getId = row => row.id) {
  return Array.isArray(rows) && Array.from(rows).every(isValid) && new Set(rows.map(getId)).size === rows.length
}

function observationIsValid(observation) {
  if (!isObject(observation)) return false
  if (['legacy-aggregate', 'aggregate'].includes(observation.kind)) {
    return observation.sets === undefined && isPositiveCount(observation.setCount) &&
      isPositiveCount(observation.reps) && isAmount(observation.weightKg) &&
      isAmount(observationMetrics(observation).volumeKg)
  }
  return observation.kind === 'individual-sets' &&
    observation.setCount === undefined && observation.reps === undefined && observation.weightKg === undefined &&
    uniqueRows(observation.sets, setIsValid) && isAmount(observationMetrics(observation).volumeKg)
}

const entryIsValid = entry => isObject(entry) && isId(entry.id) && exerciseIsValid(entry.exercise)
const supportedAlias = value => value === undefined || isText(value) || isCount(value)

export function prescriptionIsValid(value) {
  return isObject(value) &&
    (value.setCount === undefined || isPositiveCount(value.setCount)) &&
    (value.reps === undefined || isPositiveCount(value.reps)) &&
    (value.weightKg === undefined || isAmount(value.weightKg))
}

export function routineIsValid(routine) {
  return isObject(routine) && isId(routine.id) && isText(routine.name) &&
    supportedAlias(routine.legacyId) &&
    uniqueRows(routine.entries, entry => entryIsValid(entry) &&
      (entry.catalog === undefined || isObject(entry.catalog)) &&
      (entry.prescription === undefined || prescriptionIsValid(entry.prescription)))
}

export function recordedEntriesAreValid(entries, active = false) {
  if (!uniqueRows(entries, entry => entryIsValid(entry) &&
    observationIsValid(entry.observation) && entry.observation.kind === 'individual-sets' &&
    (entry.catalog === undefined || isObject(entry.catalog)) &&
    (active ? (entry.prescription === undefined || prescriptionIsValid(entry.prescription)) &&
      (entry.targets === undefined || prescriptionIsValid(entry.targets)) : entry.observation.sets.length > 0))) return false
  const setIds = entries.flatMap(entry => entry.observation.sets.map(set => set.id))
  return new Set(setIds).size === setIds.length
}

export function aggregateEntriesAreValid(entries, kind = 'aggregate') {
  return uniqueRows(entries, entry => entryIsValid(entry) &&
    observationIsValid(entry.observation) && entry.observation.kind === kind)
}

export function sessionIsValid(session, active = false) {
  if (!isObject(session) || !isId(session.id) || !isText(session.routineName) ||
      !supportedAlias(session.legacyId) ||
      (session.routineId !== undefined && !isId(session.routineId)) ||
      (session.startedAt !== undefined && !isInstant(session.startedAt))) return false

  if (!['legacy', 'recorded', 'logged-aggregate'].includes(session.source)) return false
  const legacy = session.source === 'legacy'
  if (!legacy && session.id.startsWith('legacy:')) return false
  const recordedSets = session.source === 'recorded'
  const entriesValid = recordedSets
    ? recordedEntriesAreValid(session.entries, active)
    : aggregateEntriesAreValid(session.entries, legacy ? 'legacy-aggregate' : 'aggregate')
  if (!entriesValid) return false

  const latest = active ? session.updatedAt : session.completedAt
  if (recordedSets && session.entries.some(entry => entry.observation.sets.some(set =>
    set.loggedAt !== undefined && (set.loggedAt < session.startedAt || set.loggedAt > latest)))) return false

  if (active) {
    return recordedSets && isInstant(session.startedAt) && isInstant(session.updatedAt) &&
      session.startedAt <= session.updatedAt && session.completedAt === undefined &&
      session.xpEarned === undefined && session.volumeKg === undefined &&
      (session.rest === undefined || restTimerIsValid(session.rest)) &&
      (session.currentEntryId === undefined || session.entries.some(entry => entry.id === session.currentEntryId))
  }

  if (session.rest !== undefined || !isInstant(session.completedAt) ||
      (session.startedAt !== undefined && session.startedAt > session.completedAt) ||
      (session.exercisesCompleted !== undefined && !isCount(session.exercisesCompleted)) ||
      (session.totalExercises !== undefined && !isCount(session.totalExercises)) ||
      (session.exercisesCompleted > session.totalExercises) ||
      (session.legacyReportedVolumeKg !== undefined && (!legacy || !isAmount(session.legacyReportedVolumeKg)))) return false

  const computed = session.entries.reduce((sum, entry) => sum + observationMetrics(entry.observation).volumeKg, 0)
  if (legacy) {
    return (session.volumeKg === undefined
      ? session.entries.length === 0
      : isAmount(session.volumeKg) && (session.entries.length === 0 || session.volumeKg === computed)) &&
      (session.xpEarned === undefined || isCount(session.xpEarned))
  }
  return session.entries.length > 0 && session.exercisesCompleted === session.entries.length &&
    isPositiveCount(session.totalExercises) && isCount(session.xpEarned) &&
    isAmount(session.volumeKg) && session.volumeKg === computed
}

export function recordIsValid(record) {
  return isObject(record) && isId(record.id) && exerciseIsValid(record.exercise) &&
    isAmount(record.bestWeightKg) && isAmount(record.bestVolumeKg) &&
    (record.updatedAt === undefined || isInstant(record.updatedAt)) &&
    (record.legacyNameKey === undefined || isText(record.legacyNameKey))
}

const achievementIsValid = item => isObject(item) && isId(item.id) && isInstant(item.unlockedAt)
const claimIsValid = item => isObject(item) && isId(item.id) && isId(item.questId) &&
  isText(item.periodId) &&
  (item.claimedAt === undefined || isInstant(item.claimedAt)) &&
  (item.xpAwarded === undefined || isCount(item.xpAwarded))

export function validateState(state) {
  if (!isObject(state) || !Number.isSafeInteger(state.schemaVersion)) {
    return { ok: false, code: 'invalid-state', issues: ['schemaVersion'] }
  }
  if (state.schemaVersion !== SCHEMA_VERSION) {
    return { ok: false, code: 'unsupported-version', version: state.schemaVersion }
  }

  const issues = []
  if (state.weightUnit !== 'kg') issues.push('weightUnit')
  if (!uniqueRows(state.routines, routineIsValid)) issues.push('routines')
  const sessionsValid = uniqueRows(state.completedSessions, session => sessionIsValid(session))
  if (!sessionsValid) issues.push('completedSessions')
  if (state.activeSession !== null && (!sessionIsValid(state.activeSession, true) ||
    (sessionsValid && state.completedSessions.some(session => session.id === state.activeSession.id)))) issues.push('activeSession')

  const progression = state.progression
  if (!isObject(progression)) {
    issues.push('progression')
  } else {
    if (!isCount(progression.xp)) issues.push('progression.xp')
    if (!isCount(progression.streak)) issues.push('progression.streak')
    if (progression.streakMilestoneReached !== undefined && typeof progression.streakMilestoneReached !== 'boolean') issues.push('progression.streakMilestoneReached')
    if (progression.lastWorkoutDay !== undefined && !isDay(progression.lastWorkoutDay)) issues.push('progression.lastWorkoutDay')
    if (!uniqueRows(progression.personalRecords, recordIsValid)) issues.push('progression.personalRecords')
    if (!uniqueRows(progression.achievements, achievementIsValid)) issues.push('progression.achievements')
    if (!uniqueRows(progression.rewardClaims, claimIsValid) ||
        !uniqueRows(progression.rewardClaims, claimIsValid, claim => JSON.stringify([claim.questId, claim.periodId]))) {
      issues.push('progression.rewardClaims')
    }
  }

  return issues.length ? { ok: false, code: 'invalid-state', issues } : { ok: true }
}
