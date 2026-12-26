const dayMilliseconds = 86400000

function localDay(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-')
}

// UTC here indexes civil dates. No local-midnight elapsed time is used.
function dayIndex(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN
  const date = new Date(`${day}T00:00:00Z`)
  return Number.isFinite(+date) && date.toISOString().startsWith(day) ? +date / dayMilliseconds : NaN
}

function addDays(date, count) {
  const next = new Date(date)
  next.setDate(next.getDate() + count)
  return next
}

function legacyWeekAliases(start) {
  const aliases = new Set()
  for (let offset = 0; offset < 7; offset++) {
    const day = addDays(start, offset)
    const year = day.getFullYear()
    const first = new Date(year, 0, 1)
    const base = dayIndex(localDay(day)) - dayIndex(localDay(first)) + first.getDay() + 1
    // The old calculation included time of day and timezone-offset drift.
    for (let week = Math.floor((base - 1) / 7) + 1; week <= Math.ceil((base + 2) / 7); week++) {
      aliases.add(`${year}-W${week}`)
    }
  }
  return aliases
}

export function levelProgress(xp) {
  const current = xp % 100
  return { level: Math.floor(xp / 100) + 1, current, target: 100, remaining: 100 - current }
}

export function getWeeklyQuestProgress(state, today = new Date()) {
  const start = addDays(today, -today.getDay())
  start.setHours(0, 0, 0, 0)
  const end = addDays(start, 7)
  const current = state.completedSessions.filter(session => {
    const completed = new Date(session.completedAt)
    return completed >= start && completed < end && completed <= today
  }).length
  const target = 3
  const periodId = `week:${localDay(start)}`
  const aliases = legacyWeekAliases(start)
  const claimed = state.progression.rewardClaims.some(claim => {
    if (claim.questId !== 'weekly-training') return false
    if (claim.periodId === periodId) return true
    if (!claim.claimedAt) return aliases.has(claim.periodId)
    const claimedAt = new Date(claim.claimedAt)
    return claimedAt >= start && claimedAt < end
  })
  return {
    title: 'Weekly Training Quest', description: 'Complete 3 workouts this week.',
    periodId, start, end, current, target, completed: current >= target, claimed,
    progressPercent: Math.min((current / target) * 100, 100), rewardXP: 100,
  }
}

export function prepareWeeklyClaim(state, expectedPeriod, today) {
  const quest = getWeeklyQuestProgress(state, today)
  if (quest.periodId !== expectedPeriod) return { ok: false, code: 'quest-period-changed' }
  if (quest.claimed) return { ok: false, code: 'already-claimed' }
  if (!quest.completed) return { ok: false, code: 'quest-incomplete' }
  const claim = {
    id: `weekly:${quest.periodId}`, questId: 'weekly-training', periodId: quest.periodId,
    claimedAt: today.toISOString(), xpAwarded: quest.rewardXP,
  }
  return {
    ok: true, claim,
    state: {
      ...state,
      progression: {
        ...state.progression,
        xp: state.progression.xp + quest.rewardXP,
        rewardClaims: [...state.progression.rewardClaims, claim],
      },
    },
  }
}

function trainingDays(state, today) {
  return new Set(state.completedSessions.flatMap(({ completedAt }) => {
    const date = new Date(completedAt)
    return date <= today && Number.isFinite(+date) ? [dayIndex(localDay(date))] : []
  }))
}

function streakRun(days, anchor, savedDay, savedCount) {
  let count = 0
  while (days.has(anchor) || anchor === savedDay) {
    if (anchor === savedDay) return count + Math.max(savedCount, streakRun(days, anchor, NaN, 0))
    count++
    anchor--
  }
  return count
}

export function currentTrainingStreak(state, today = new Date()) {
  const days = trainingDays(state, today)
  const current = dayIndex(localDay(today))
  const savedCount = state.progression.streak
  const stored = dayIndex(state.progression.lastWorkoutDay)
  const savedDay = stored <= current && savedCount > 0 ? stored : NaN
  const anchor = days.has(current) || savedDay === current ? current : current - 1
  return streakRun(days, anchor, savedDay, savedCount)
}

export function trainingStreakAfterCompletion(state, today) {
  const progression = state.progression
  const streak = currentTrainingStreak(state, today)
  const earned = progression.streakMilestoneReached || progression.streak >= 7 || streak >= 7
  return {
    ...progression, lastWorkoutDay: localDay(today), streak,
    ...(earned ? { streakMilestoneReached: true } : {}),
  }
}

export function achievementProgress(state, today = new Date()) {
  const { xp, streak, streakMilestoneReached } = state.progression
  const count = state.completedSessions.length
  const exercises = state.completedSessions.reduce((sum, session) => sum + (session.exercisesCompleted ?? 0), 0)
  const days = [...trainingDays(state, today)].sort((a, b) => a - b)
  let run = 0
  const reachedSeven = days.some((day, index) => {
    run = day === days[index - 1] + 1 ? run + 1 : 1
    return run >= 7
  })
  return {
    first: [count, 1], levelFive: [levelProgress(xp).level, 5],
    streakSeven: [streakMilestoneReached || streak >= 7 || reachedSeven ? 7 : currentTrainingStreak(state, today), 7],
    exercisesHundred: [exercises, 100], questsTen: [count, 10],
  }
}

export function achievementEligibility(state, today) {
  return Object.fromEntries(Object.entries(achievementProgress(state, today))
    .map(([key, [current, target]]) => [key, current >= target]))
}
