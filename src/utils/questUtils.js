function getWeekKey() {
  const today = new Date()

  const year = today.getFullYear()

  const firstDayOfYear = new Date(year, 0, 1)
  const pastDaysOfYear =
    (today - firstDayOfYear) / (1000 * 60 * 60 * 24)

  const weekNumber = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7)

  return `${year}-W${weekNumber}`
}

export function getThisWeekCompletedWorkouts() {
  const completedWorkouts =
    JSON.parse(localStorage.getItem('completedWorkouts')) || []

  const today = new Date()
  const startOfWeek = new Date(today)

  startOfWeek.setDate(today.getDate() - today.getDay())
  startOfWeek.setHours(0, 0, 0, 0)

  return completedWorkouts.filter((workout) => {
    const workoutDate = new Date(workout.date)
    return workoutDate >= startOfWeek
  })
}

export function getWeeklyQuestProgress() {
  const weeklyWorkouts = getThisWeekCompletedWorkouts()

  const target = 3
  const current = weeklyWorkouts.length
  const completed = current >= target

  const weekKey = getWeekKey()
  const alreadyClaimed = localStorage.getItem(`weeklyClaim-${weekKey}`)

  return {
    title: 'Weekly Training Quest',
    description: 'Complete 3 workouts this week.',
    current,
    target,
    completed,
    claimed: !!alreadyClaimed,
    progressPercent: Math.min((current / target) * 100, 100),
    rewardXP: 100,
  }
}

export function claimWeeklyQuestReward() {
  const quest = getWeeklyQuestProgress()

  if (!quest.completed) {
    return {
      success: false,
      message: 'Weekly quest is not completed yet.',
    }
  }

  if (quest.claimed) {
    return {
      success: false,
      message: 'Reward already claimed this week.',
    }
  }

  const currentXP = Number(localStorage.getItem('xp')) || 0
  localStorage.setItem('xp', currentXP + quest.rewardXP)

  const weekKey = getWeekKey()
  localStorage.setItem(`weeklyClaim-${weekKey}`, 'true')

  return {
    success: true,
    message: `Weekly quest reward claimed! +${quest.rewardXP} XP`,
  }
}