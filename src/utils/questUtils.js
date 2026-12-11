function getWeekKey(today) {
  const year = today.getFullYear()
  const firstDay = new Date(year, 0, 1)
  const days = (today - firstDay) / 86400000
  return `${year}-W${Math.ceil((days + firstDay.getDay() + 1) / 7)}`
}

export function getWeeklyQuestProgress(state, today = new Date()) {
  const start = new Date(today)
  start.setDate(today.getDate() - today.getDay())
  start.setHours(0, 0, 0, 0)
  const current = state.completedSessions.filter(session => new Date(session.completedAt) >= start).length
  const target = 3
  const periodId = getWeekKey(today)
  const claimed = state.progression.rewardClaims.some(claim =>
    claim.questId === 'weekly-training' && claim.periodId === periodId)
  return {
    title: 'Weekly Training Quest',
    description: 'Complete 3 workouts this week.',
    periodId, current, target, completed: current >= target, claimed,
    progressPercent: Math.min((current / target) * 100, 100),
    rewardXP: 100,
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

export function legacyStreak(progression, today) {
  const last = progression.lastWorkoutDay
  const lastWorkoutDay = [
    today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0'),
  ].join('-')
  const previous = new Date(`${last}T00:00:00`)
  const midnight = new Date(`${lastWorkoutDay}T00:00:00`)
  const difference = (midnight - previous) / 86400000
  const streak = !last || difference > 1 ? 1 : progression.streak + Number(difference === 1)
  return { ...progression, lastWorkoutDay, streak }
}

export function achievementEligibility(state) {
  const { xp, streak } = state.progression
  const count = state.completedSessions.length
  const exercises = state.completedSessions.reduce((sum, session) => sum + (session.exercisesCompleted ?? 0), 0)
  return {
    first: count >= 1, levelFive: Math.floor(xp / 100) + 1 >= 5,
    streakSeven: streak >= 7, exercisesHundred: exercises >= 100, questsTen: count >= 10,
  }
}
