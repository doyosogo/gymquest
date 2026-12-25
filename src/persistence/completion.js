import {
  isCount, isId, isInstant, isObject, observationMetrics, recordedEntriesAreValid,
  aggregateEntriesAreValid, sessionIsValid, validateState,
} from './model.js'

export function createEntityId() {
  return crypto.randomUUID()
}

export function compareRecord(previous, metrics, updatedAt) {
  if (metrics.maxWeightKg === null) return previous
  const bestWeightKg = Math.max(previous?.bestWeightKg ?? 0, metrics.maxWeightKg)
  const bestVolumeKg = Math.max(previous?.bestVolumeKg ?? 0, metrics.volumeKg)
  if (previous && bestWeightKg === previous.bestWeightKg && bestVolumeKg === previous.bestVolumeKg) return previous
  return { ...previous, bestWeightKg, bestVolumeKg, updatedAt }
}

export function prepareCompletion(state, proposal) {
  const validation = validateState(state)
  if (!validation.ok) return validation
  if (!isObject(proposal) || !isId(proposal.id) || proposal.id.startsWith('legacy:')) {
    return { ok: false, code: 'invalid-completion' }
  }
  if (state.completedSessions.some(session => session.id === proposal.id)) {
    return { ok: false, code: 'already-completed' }
  }

  const active = state.activeSession
  const aggregate = proposal.source === 'logged-aggregate'
  if (active && (aggregate || active.id !== proposal.id)) return { ok: false, code: 'active-session-mismatch' }
  const entriesValid = aggregate ? aggregateEntriesAreValid(proposal.entries) : recordedEntriesAreValid(proposal.entries)
  if (!entriesValid || !proposal.entries.length ||
      !isCount(proposal.totalExercises) || proposal.totalExercises < proposal.entries.length ||
      !isInstant(proposal.completedAt)) return { ok: false, code: 'invalid-completion' }
  if (active && (proposal.completedAt < active.updatedAt ||
      proposal.totalExercises !== active.entries.length ||
      proposal.entries.length !== active.entries.filter(entry => entry.observation.sets.length > 0).length ||
      proposal.entries.some(entry => !active.entries.some(draftEntry =>
        draftEntry.id === entry.id && JSON.stringify(draftEntry.exercise) === JSON.stringify(entry.exercise) &&
        JSON.stringify(draftEntry.observation) === JSON.stringify(entry.observation) &&
        JSON.stringify(draftEntry.catalog) === JSON.stringify(entry.catalog))))) {
    return { ok: false, code: 'active-session-mismatch' }
  }

  let entries
  try {
    entries = structuredClone(proposal.entries)
  } catch {
    return { ok: false, code: 'invalid-completion' }
  }
  const exercisesCompleted = entries.length
  const xpEarned = exercisesCompleted * 10 + (exercisesCompleted === proposal.totalExercises ? 50 : 0)
  const metrics = entries.map(entry => observationMetrics(entry.observation))
  const session = {
    id: proposal.id,
    source: aggregate ? 'logged-aggregate' : 'recorded',
    routineName: active ? active.routineName : proposal.routineName,
    completedAt: proposal.completedAt,
    totalExercises: proposal.totalExercises,
    exercisesCompleted,
    entries,
    volumeKg: metrics.reduce((sum, entry) => sum + entry.volumeKg, 0),
    xpEarned,
  }
  const source = active ?? proposal
  if (source.routineId !== undefined) session.routineId = source.routineId
  if (source.startedAt !== undefined) session.startedAt = source.startedAt
  if (!sessionIsValid(session)) return { ok: false, code: 'invalid-completion' }

  const priorRecords = new Map(state.progression.personalRecords.map(record => [record.id, record]))
  const records = new Map(priorRecords)
  const changed = new Set()
  for (const [index, entry] of entries.entries()) {
    if (!entry.exercise.exerciseId || metrics[index].maxWeightKg === null) continue
    const id = `pr:${entry.exercise.exerciseId}`
    const previous = records.get(id)
    const record = compareRecord(previous, metrics[index], session.completedAt)
    if (record !== previous) {
      records.set(id, { ...record, id, exercise: { ...entry.exercise } })
      changed.add(id)
    }
  }

  const candidate = {
    ...state,
    completedSessions: [...state.completedSessions, session],
    activeSession: null,
    progression: {
      ...state.progression,
      xp: state.progression.xp + xpEarned,
      personalRecords: [...records.values()],
    },
  }
  const result = validateState(candidate)
  if (!result.ok) return result
  const recordHighlights = [...changed].flatMap(id => {
    const prior = priorRecords.get(id)
    const record = records.get(id)
    const improvedWeight = record.bestWeightKg > (prior?.bestWeightKg ?? 0)
    const improvedVolume = record.bestVolumeKg > (prior?.bestVolumeKg ?? 0)
    if (!improvedWeight && !improvedVolume) return []
    return [{ id, name: record.exercise.name,
      ...(improvedWeight ? { weightKg: record.bestWeightKg } : {}),
      ...(improvedVolume ? { volumeKg: record.bestVolumeKg } : {}),
    }]
  })
  return { ok: true, status: 'prepared', state: candidate, session, recordHighlights }
}

export function persistCompletion(repository, proposal) {
  const current = repository.read()
  if (!current.ok) return current
  if (current.status !== 'saved') return { ok: false, code: 'state-required' }
  const prepared = prepareCompletion(current.state, proposal)
  if (!prepared.ok) return prepared
  const saved = repository.write(prepared.state, current.revision)
  if (!saved.ok) return saved
  return { ok: true, status: 'completed', session: prepared.session, state: saved.state }
}
