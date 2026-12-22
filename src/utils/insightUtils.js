export function getDashboardData(state) {
  const routine = state.routines.findLast(item => item.entries.length > 0)
  const sessions = [...state.completedSessions].sort((a, b) => a.completedAt.localeCompare(b.completedAt))
  const recorded = sessions.filter(session => Number.isFinite(session.volumeKg))
  return {
    routine,
    workoutCount: sessions.length,
    volumeCount: recorded.length,
    totalVolume: recorded.length ? recorded.reduce((sum, session) => sum + session.volumeKg, 0) : null,
    progress: sessions.slice(-7).map((session, index, list) => ({
      id: session.id,
      label: `#${sessions.length - list.length + index + 1}`,
      name: session.routineName,
      volume: session.volumeKg ?? null,
    })),
    recent: sessions.slice(-3).reverse(),
    records: [...state.progression.personalRecords].sort((a, b) => b.bestWeightKg - a.bestWeightKg).slice(0, 3),
  }
}
