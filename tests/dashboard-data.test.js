import { describe, expect, it } from 'vitest'
import { getDashboardData } from '../src/utils/insightUtils.js'
import { getWeeklyQuestProgress } from '../src/utils/questUtils.js'

const session = (id, day, volumeKg) => ({
  id, routineName: id, completedAt: new Date(2026, 5, day, 12).toISOString(), volumeKg,
})
const state = (routines = [], completedSessions = [], personalRecords = [], rewardClaims = []) => ({
  routines, completedSessions, progression: { personalRecords, rewardClaims },
})

describe('dashboard overview', () => {
  it('distinguishes fresh data from a recorded workout with zero volume', () => {
    expect(getDashboardData(state())).toMatchObject({ routine: undefined, workoutCount: 0, totalVolume: null, progress: [], records: [] })
    const zero = session('bodyweight', 5, 0)
    expect(getDashboardData(state([], [zero]))).toMatchObject({
      workoutCount: 1, totalVolume: 0, volumeCount: 1, progress: [{ volume: 0 }], recent: [zero],
    })
  })

  it('selects the last usable plan in saved order without requiring workout history', () => {
    const upper = { name: 'Upper Body A', entries: [{ id: 'press' }] }
    const lower = { name: 'Lower Body A', entries: [{ id: 'squat' }] }
    expect(getDashboardData(state([upper])).routine).toBe(upper)
    expect(getDashboardData(state([upper, lower, { name: 'Empty', entries: [] }])).routine).toBe(lower)
  })

  it('sums recorded volume once and preserves unknown history and chronological ordering', () => {
    const sessions = [session('latest', 6, 0), session('earlier', 4, 612), session('imported', 5, undefined)]
    const result = getDashboardData(state([], sessions))
    expect(result.workoutCount).toBe(3)
    expect(result.totalVolume).toBe(612)
    expect(result.volumeCount).toBe(2)
    expect(result.recent.map(item => item.id)).toEqual(['latest', 'imported', 'earlier'])
    expect(result.progress.map(item => item.volume)).toEqual([612, null, 0])
    expect(sessions[0].id).toBe('latest')
  })

  it('bounds history previews and keeps unresolved records separate', () => {
    const workouts = Array.from({ length: 9 }, (_, index) => session(String(index + 1), index + 1, 100))
    const legacy = { exercise: { name: 'Press' }, legacyNameKey: 'press', bestWeightKg: 120, bestVolumeKg: 480 }
    const catalog = { exercise: { name: 'Press', exerciseId: 'local:press' }, bestWeightKg: 100, bestVolumeKg: 700 }
    const result = getDashboardData(state([], workouts, [catalog, legacy]))
    expect(result.progress.map(item => item.label)).toEqual(['#3', '#4', '#5', '#6', '#7', '#8', '#9'])
    expect(result.recent.map(item => item.id)).toEqual(['9', '8', '7'])
    expect(result.records).toEqual([legacy, catalog])
  })

  it('uses the existing weekly goal for partial, eligible and claimed states', () => {
    const today = new Date(2026, 5, 3, 18)
    const completed = [session('sun', 1, 50), session('mon', 2, 100), session('tue', 3, 200)]
    expect(getWeeklyQuestProgress(state([], completed.slice(0, 1)), today)).toMatchObject({ current: 1, target: 3, completed: false })
    const eligible = getWeeklyQuestProgress(state([], completed), today)
    expect(eligible).toMatchObject({ current: 3, completed: true, claimed: false, rewardXP: 100 })
    expect(getWeeklyQuestProgress(state([], completed, [], [{ questId: 'weekly-training', periodId: eligible.periodId }]), today).claimed).toBe(true)
  })
})
