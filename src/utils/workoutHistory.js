import { observationMetrics } from '../persistence/model.js'

export const HISTORY_PERIODS = { all: 0, week: 7, month: 30 }

export function workoutPath(id, summary = false) {
  return `/history/${encodeURIComponent(id)}${summary ? '/complete' : ''}`
}

export function findWorkout(sessions, id) {
  return sessions.find(session => session.id === id) ?? null
}

export function workoutStats(session) {
  const entries = session.entries
  const individual = session.source === 'recorded'
  return {
    exercises: session.exercisesCompleted ?? (entries.length ? entries.length : null),
    sets: individual ? entries.reduce((total, entry) => total + entry.observation.sets.length, 0) : null,
    volumeKg: individual
      ? entries.reduce((total, entry) => total + observationMetrics(entry.observation).volumeKg, 0)
      : session.volumeKg ?? null,
    xp: session.xpEarned ?? null,
  }
}

function normalise(text) {
  return text.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function localPeriodStart(now, days) {
  const cutoff = new Date(now)
  cutoff.setHours(0, 0, 0, 0)
  cutoff.setDate(cutoff.getDate() - (days - 1))
  return cutoff
}

export function filterWorkoutHistory(sessions, { query = '', period = 'all', now = new Date() } = {}) {
  const days = Object.hasOwn(HISTORY_PERIODS, period) ? HISTORY_PERIODS[period] : 0
  const cutoff = localPeriodStart(now, days)
  const term = normalise(query)
  return sessions.filter(session => {
    if (!normalise(session.routineName).includes(term)) return false
    const completedAt = new Date(session.completedAt)
    return !days || (completedAt >= cutoff && completedAt <= now)
  }).reverse().sort((a, b) => b.completedAt.localeCompare(a.completedAt))
}

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const numbers = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const scientific = new Intl.NumberFormat(undefined, { notation: 'scientific', maximumFractionDigits: 3 })
export const formatWorkoutDate = value => date.format(new Date(value))
export const formatWorkoutNumber = value => (value >= 1e12 || (value > 0 && value < .001) ? scientific : numbers).format(value)
export const formatWorkoutVolume = value => value === null ? 'Unavailable' : `${formatWorkoutNumber(value)} kg`
