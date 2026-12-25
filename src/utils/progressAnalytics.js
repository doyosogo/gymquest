import { observationMetrics } from '../persistence/model.js'
import { formatWorkoutDate, localPeriodStart } from './workoutHistory.js'

export const PROGRESS_PERIODS = [
  { days: 7, label: 'Last 7 days' }, { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' }, { days: 0, label: 'All time' },
]
export const DAILY_CHART_LIMIT = 90
export const ALL_TIME_WEEKS = 13

export function chronologicalSessions(completedSessions) {
  return [...completedSessions].sort((a, b) => a.completedAt.localeCompare(b.completedAt))
}

export function progressWindow(days, now) {
  return days ? { from: localPeriodStart(now, days).getTime(), to: now.getTime() }
    : { from: -Infinity, to: Infinity }
}

const within = (time, window) => time >= window.from && time <= window.to
const dateKey = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('/')
const shift = (date, days) => {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}
const monday = date => shift(localPeriodStart(date, 1), -((date.getDay() + 6) % 7))
const addKnown = (acc, value) => value === null ? acc : (acc ?? 0) + value
const finite = value => Number.isFinite(value) ? value : null

function exerciseMetrics(observation) {
  const metrics = observationMetrics(observation)
  return {
    maxWeightKg: metrics.maxWeightKg,
    volumeKg: metrics.maxWeightKg === null ? null : metrics.volumeKg,
  }
}

function sessionVolume(session) {
  // Legacy totals can be the only saved evidence. A recorded session with no external
  // loads must stay unknown even though the persistence total for it is zero.
  if (session.source !== 'recorded') return session.volumeKg ?? null
  return finite(session.entries.reduce((total, entry) =>
    addKnown(total, exerciseMetrics(entry.observation).volumeKg), null))
}

function consistencyWeeks(trainingDates, window, now) {
  if (!trainingDates.size) return []
  const dates = [...trainingDates.values()]
  const lastDay = window.to === Infinity ? dates.at(-1) : now
  const lastWeek = monday(lastDay)
  const earliest = monday(dates[0])
  const boundedStart = monday(new Date(window.from === -Infinity ? dates[0] : window.from))
  const start = window.from === -Infinity
    ? new Date(Math.max(earliest.getTime(), shift(lastWeek, -(ALL_TIME_WEEKS - 1) * 7).getTime()))
    : boundedStart
  const counts = new Map()
  for (const date of dates) {
    const key = dateKey(monday(date))
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const weeks = []
  for (let week = start; week <= lastWeek; week = shift(week, 7)) {
    weeks.push({ date: week.getTime(), days: counts.get(dateKey(week)) ?? 0 })
  }
  return weeks
}

export function summariseProgress(sessions, window, now) {
  const selected = sessions.filter(session => within(Date.parse(session.completedAt), window))
  const trainingDates = new Map()
  const daily = new Map()
  let volumeKg = null
  let volumeSessions = 0
  let incompleteVolumeSessions = 0
  let loggedSets = 0
  let individualSessions = 0
  for (const session of selected) {
    const day = localPeriodStart(new Date(session.completedAt), 1)
    const key = dateKey(day)
    trainingDates.set(key, day)
    const volume = sessionVolume(session)
    volumeKg = addKnown(volumeKg, volume)
    volumeSessions += Number(volume !== null)
    incompleteVolumeSessions += Number(session.source === 'recorded' && volume !== null && session.entries.some(entry =>
      entry.observation.sets.some(set => set.load.kind === 'unknown')))
    const bucket = daily.get(key) ?? { date: day.getTime(), volumeKg: null, sessions: 0, missing: 0 }
    bucket.volumeKg = addKnown(bucket.volumeKg, volume)
    bucket.sessions += 1
    bucket.missing += Number(volume === null)
    daily.set(key, bucket)
    if (session.source === 'recorded') {
      individualSessions += 1
      for (const entry of session.entries) loggedSets += entry.observation.sets.length
    }
  }
  return {
    workouts: selected.length, trainingDays: trainingDates.size, volumeKg: finite(volumeKg), volumeSessions, incompleteVolumeSessions,
    loggedSets: individualSessions ? loggedSets : null, individualSessions,
    daily: [...daily.values()].map(day => ({ ...day, volumeKg: finite(day.volumeKg) })),
    weeks: consistencyWeeks(trainingDates, window, now),
  }
}

export function indexExercisePerformance(sessions) {
  const exercises = new Map()
  for (const session of sessions) {
    const date = Date.parse(session.completedAt)
    for (const [position, entry] of session.entries.entries()) {
      const identity = entry.exercise.exerciseId
      const key = identity ? `identified:${identity}` : `unresolved:${JSON.stringify([session.id, entry.id])}`
      const exercise = exercises.get(key) ?? { key, identity, name: entry.exercise.name, sessions: new Map() }
      const point = exercise.sessions.get(session.id) ?? {
        id: session.id, date, routineName: session.routineName, weightKg: null, volumeKg: null,
      }
      const metrics = exerciseMetrics(entry.observation)
      point.weightKg = metrics.maxWeightKg === null ? point.weightKg : Math.max(point.weightKg ?? 0, metrics.maxWeightKg)
      point.volumeKg = addKnown(point.volumeKg, metrics.volumeKg)
      exercise.sessions.set(session.id, point)
      exercise.name = entry.exercise.name
      if (!identity) exercise.detail = `${formatWorkoutDate(date)} · ${session.routineName} #${position + 1}`
      exercise.label = identity ? exercise.name : `${exercise.name} · Unresolved · ${exercise.detail}`
      exercises.set(key, exercise)
    }
  }
  // Include the identity in the label only when a matched name would otherwise be ambiguous.
  const labelCounts = new Map()
  for (const exercise of exercises.values()) labelCounts.set(exercise.label, (labelCounts.get(exercise.label) ?? 0) + 1)
  return [...exercises.values()].map(exercise => ({
    ...exercise,
    label: labelCounts.get(exercise.label) > 1 && exercise.identity ? `${exercise.label} · ${exercise.identity}` : exercise.label,
    sessions: [...exercise.sessions.values()].map(point => ({ ...point, volumeKg: finite(point.volumeKg) })),
  })).sort((a, b) => Number(!a.identity) - Number(!b.identity) || a.label.localeCompare(b.label))
}

export function exercisePerformance(exercise, window) {
  const sessions = exercise?.sessions.filter(point => within(point.date, window)) ?? []
  return {
    sessions,
    latest: sessions.at(-1),
    maxWeightKg: sessions.reduce((best, point) => point.weightKg === null ? best : Math.max(best ?? 0, point.weightKg), null),
  }
}

const searchText = text => text.trim().replace(/\s+/g, ' ').toLowerCase()
export function matchesProgressName(name, query) {
  return searchText(name).includes(searchText(query))
}

export function searchPersonalRecords(records, query) {
  return records.filter(record => matchesProgressName(record.exercise.name, query))
    .sort((a, b) => b.bestWeightKg - a.bestWeightKg || a.exercise.name.localeCompare(b.exercise.name))
}
