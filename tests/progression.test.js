import process from 'node:process'
import { expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { emptyState, validateState } from '../src/persistence/model.js'
import {
  achievementEligibility, currentTrainingStreak, getWeeklyQuestProgress, levelProgress,
  prepareWeeklyClaim, trainingStreakAfterCompletion,
} from '../src/utils/questUtils.js'

const date = (day, hour = 12) => new Date(2026, 11, day, hour)
const stateWith = (...dates) => ({
  ...emptyState(), completedSessions: dates.map(completedAt => ({ completedAt: completedAt.toISOString() })),
})
const weekly = (periodId, claimedAt) => ({
  questId: 'weekly-training', periodId, ...(claimedAt ? { claimedAt: claimedAt.toISOString() } : {}),
})

it('keeps lifetime XP and within-level progress distinct at exact thresholds and high levels', () => {
  expect([0, 99, 100, 400, 999999].map(levelProgress)).toEqual([
    { level: 1, current: 0, target: 100, remaining: 100 },
    { level: 1, current: 99, target: 100, remaining: 1 },
    { level: 2, current: 0, target: 100, remaining: 100 },
    { level: 5, current: 0, target: 100, remaining: 100 },
    { level: 10000, current: 99, target: 100, remaining: 1 },
  ])
})

it('counts completed sessions through now in a local Sunday week across the year boundary', () => {
  const state = stateWith(date(26), date(27, 0), date(27), date(31), date(32), date(32, 23), date(34))
  state.completedSessions.push({ completedAt: 'not-a-date' })
  state.activeSession = { startedAt: date(32).toISOString() }
  expect(getWeeklyQuestProgress(state, date(26)).periodId).toBe('week:2026-12-20')
  expect(getWeeklyQuestProgress(state, date(32))).toMatchObject({
    periodId: 'week:2026-12-27', current: 4, target: 3, rewardXP: 100, completed: true,
  })
  expect(getWeeklyQuestProgress(state, date(33)).periodId).toBe('week:2026-12-27')
  expect(getWeeklyQuestProgress(state, date(34, 0))).toMatchObject({ periodId: 'week:2027-01-03', current: 0 })
})

it('protects dated and undated legacy claims without rewriting them, including both years’ identifiers', () => {
  const state = stateWith(date(27), date(30), date(31))
  for (const claim of [weekly('2026-W53', date(31)), weekly('2026-W53'), weekly('2027-W1')]) {
    state.progression.rewardClaims = [claim]
    expect(prepareWeeklyClaim(state, 'week:2026-12-27', date(32))).toEqual({ ok: false, code: 'already-claimed' })
    expect(state.progression.rewardClaims).toEqual([claim])
  }
  state.progression.rewardClaims = [weekly('2026-W53', date(26))]
  const result = prepareWeeklyClaim(state, 'week:2026-12-27', date(32))
  expect(result.ok).toBe(true)
  expect(result.state.progression.xp).toBe(100)
  expect(result.state.progression.rewardClaims).toHaveLength(2)
  expect(prepareWeeklyClaim(result.state, result.claim.periodId, date(33)).code).toBe('already-claimed')
  expect(prepareWeeklyClaim(result.state, result.claim.periodId, date(34)).code).toBe('quest-period-changed')
})

it('deduplicates training dates and retains a streak through the next day only', () => {
  const state = stateWith(date(28), date(29), date(29, 13), date(30), date(32))
  expect(currentTrainingStreak(state, date(30))).toBe(3)
  expect(currentTrainingStreak(state, date(31))).toBe(3)
  expect(currentTrainingStreak(state, date(32, 0))).toBe(0)
  expect(currentTrainingStreak(state, date(32))).toBe(1)
  expect(state.progression.streak).toBe(0)
})

it('retains migrated streak eligibility across a new completion after a gap', () => {
  const state = stateWith(date(31))
  Object.assign(state.progression, { xp: 399, streak: 7, lastWorkoutDay: '2026-12-01' })
  expect(currentTrainingStreak(state, date(31))).toBe(1)
  expect(achievementEligibility(state, date(31))).toMatchObject({ first: true, levelFive: false, streakSeven: true })
  const progression = trainingStreakAfterCompletion(state, date(31))
  expect(progression).toMatchObject({ streak: 1, streakMilestoneReached: true, xp: 399 })
  expect(validateState({ ...emptyState(), progression }).ok).toBe(true)
  expect(validateState({ ...emptyState(), progression: { ...progression, streakMilestoneReached: 1 } }).ok).toBe(false)
  expect(achievementEligibility({ ...state, progression }, date(31)).streakSeven).toBe(true)
})

it('uses 100 recorded entries and ten sessions for the existing achievement thresholds', () => {
  const state = stateWith(...Array.from({ length: 10 }, (_, index) => date(19 + index)))
  state.progression.xp = 400
  state.completedSessions.forEach(session => { session.exercisesCompleted = 10 })
  const before = structuredClone(state)
  expect(achievementEligibility(state, date(30))).toEqual({
    first: true, levelFive: true, streakSeven: true, exercisesHundred: true, questsTen: true,
  })
  expect(state).toEqual(before)
})

it.each([
  ['Australia/Adelaide', 2026, 9, 4, 23],
  ['America/New_York', 2026, 10, 1, 25],
])('uses calendar dates when %s has a %i-year DST transition', (TZ, year, month, day, hours) => {
  const result = execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { emptyState } from './src/persistence/model.js'
    import { currentTrainingStreak, getWeeklyQuestProgress } from './src/utils/questUtils.js'
    const sunday = new Date(${year}, ${month}, ${day})
    const monday = new Date(${year}, ${month}, ${day} + 1)
    const saturday = new Date(${year}, ${month}, ${day} - 1)
    const state = emptyState()
    state.completedSessions = [saturday, sunday, monday].map(completedAt => ({ completedAt: completedAt.toISOString() }))
    const { current, start } = getWeeklyQuestProgress(state, monday)
    console.log(JSON.stringify([current, currentTrainingStreak(state, monday), +start === +sunday, (monday - sunday) / 3600000]))
  `], { env: { ...process.env, TZ } })
  expect(JSON.parse(result)).toEqual([2, 3, true, hours])
})
