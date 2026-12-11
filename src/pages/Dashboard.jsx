import { useRef, useState } from 'react'
import { usePersistence, persistenceMessage } from '../persistence/appContext.js'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { motion } from 'framer-motion'
import { getWeeklyQuestProgress } from '../utils/questUtils'
import { getProgressInsights } from '../utils/insightUtils'

function Dashboard() {
  const { view, store } = usePersistence()
  const { xp, streak } = view.state.progression
  const completedWorkouts = view.state.completedSessions
  const weeklyQuest = getWeeklyQuestProgress(view.state)
  const insights = getProgressInsights(view.state)
  const pending = useRef(false)
  const [claiming, setClaiming] = useState(false)
  const [feedback, setFeedback] = useState(null)

  async function handleClaimReward() {
    if (pending.current) return
    pending.current = true
    setClaiming(true)
    const result = await store.claimWeekly(view.revision, weeklyQuest.periodId)
    setFeedback(result.ok
      ? { ok: true, text: `Weekly quest reward claimed! +${result.claim.xpAwarded} XP` }
      : { ok: false, text: persistenceMessage(result.code) })
    pending.current = false
    setClaiming(false)
  }

  const level = Math.floor(xp / 100) + 1
  const xpIntoLevel = xp % 100

  const heroTitle =
    level >= 10
      ? 'Quest Champion'
      : level >= 5
      ? 'Iron Adventurer'
      : level >= 3
      ? 'Training Knight'
      : 'Rookie Lifter'

  const totalQuests = completedWorkouts.length
  const totalExercises = completedWorkouts.reduce(
    (sum, workout) => sum + (workout.exercisesCompleted ?? 0),
    0
  )

  const xpChartData = completedWorkouts.slice(-7).map((workout, index) => ({
    name: `Q${index + 1}`,
    xp: workout.xpEarned ?? 0,
  }))

  const volumeChartData = completedWorkouts.slice(-7).map((workout, index) => ({
    name: `Q${index + 1}`,
    volume: workout.volumeKg ?? 0,
  }))

  const cardStyle =
    'rounded-2xl border border-white/10 bg-slate-900/70 p-6 shadow-xl shadow-blue-950/20 backdrop-blur'

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <h1 className="mb-6 text-3xl font-bold">Dashboard</h1>

      <section className={`${cardStyle} relative overflow-hidden`}>
        <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-5">
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.4 }}
              className="flex h-24 w-24 items-center justify-center rounded-2xl border border-yellow-400/40 bg-yellow-500/10 text-5xl shadow-lg shadow-yellow-500/10"
            >
              🏋️
            </motion.div>

            <div>
              <p className="text-sm uppercase tracking-widest text-yellow-400">
                Hero Profile
              </p>

              <h2 className="mt-1 text-4xl font-bold">Level {level}</h2>

              <p className="mt-1 text-lg font-semibold text-slate-300">
                {heroTitle}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Keep completing quests to evolve your training rank.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 px-5 py-4 text-center backdrop-blur">
            <p className="text-sm text-slate-400">Current Streak</p>
            <p className="mt-1 text-3xl font-bold">🔥 {streak}</p>
            <p className="text-xs text-slate-500">
              day{streak !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        <div className="relative mt-6">
          <div className="mb-2 flex justify-between text-sm text-slate-400">
            <span>XP Progress</span>
            <span>{xpIntoLevel} / 100 XP</span>
          </div>

          <div className="h-4 overflow-hidden rounded-full bg-slate-800">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${xpIntoLevel}%` }}
              transition={{ duration: 0.8 }}
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-yellow-400"
            />
          </div>
        </div>
      </section>

      {weeklyQuest && (
        <section className={`mt-6 ${cardStyle}`}>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm uppercase tracking-widest text-yellow-400">
                Quest Board
              </p>

              <h2 className="mt-1 text-2xl font-bold">
                {weeklyQuest.completed ? '🏆 ' : '🎯 '}
                {weeklyQuest.title}
              </h2>

              <p className="mt-2 text-slate-400">{weeklyQuest.description}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 px-5 py-4 text-center">
              <p className="text-sm text-slate-400">Progress</p>
              <p className="mt-1 text-3xl font-bold">
                {weeklyQuest.current}/{weeklyQuest.target}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex justify-between text-sm text-slate-400">
              <span>Weekly progress</span>
              <span>{Math.round(weeklyQuest.progressPercent)}%</span>
            </div>

            <div className="h-4 overflow-hidden rounded-full bg-slate-800">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${weeklyQuest.progressPercent}%` }}
                transition={{ duration: 0.8 }}
                className="h-full rounded-full bg-gradient-to-r from-yellow-500 to-green-400"
              />
            </div>

            <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <p className="text-sm font-semibold">
                {weeklyQuest.completed
                  ? weeklyQuest.claimed
                    ? 'Weekly quest reward already claimed.'
                    : `Weekly quest completed. Claim +${weeklyQuest.rewardXP} XP.`
                  : `${weeklyQuest.target - weeklyQuest.current} more workout${
                      weeklyQuest.target - weeklyQuest.current !== 1 ? 's' : ''
                    } to complete this quest.`}
              </p>

              <button
                onClick={handleClaimReward}
                disabled={claiming || !weeklyQuest.completed || weeklyQuest.claimed}
                className={`rounded-lg px-4 py-2 font-semibold transition ${
                  weeklyQuest.claimed
                    ? 'cursor-not-allowed bg-green-700 text-white'
                    : weeklyQuest.completed
                    ? 'bg-yellow-500 text-slate-950 hover:bg-yellow-400'
                    : 'cursor-not-allowed bg-slate-700 text-slate-400'
                }`}
              >
                {weeklyQuest.claimed ? 'Claimed' : claiming ? 'Saving…' : 'Claim Reward'}
              </button>
            </div>
          </div>
          {feedback && <p className="mt-3" role={feedback.ok ? 'status' : 'alert'}>{feedback.text}</p>}
        </section>
      )}

      {insights && (
        <section className={`mt-6 ${cardStyle}`}>
          <p className="text-sm uppercase tracking-widest text-yellow-400">
            Progress Insights
          </p>

          <h2 className="mt-1 text-2xl font-bold">Training Analysis</h2>

          {!insights.hasData ? (
            <p className="mt-3 text-slate-400">{insights.message}</p>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm text-slate-400">Total Volume</p>
                <p className="mt-1 text-2xl font-bold">
                  {insights.totalVolume} kg
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm text-slate-400">Average Volume</p>
                <p className="mt-1 text-2xl font-bold">
                  {insights.averageVolume} kg
                </p>
              </div>

              {insights.strongestLift && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-4 md:col-span-2">
                  <p className="text-sm text-slate-400">Strongest Lift</p>
                  <p className="mt-1 text-xl font-semibold capitalize">
                    🏆 {insights.strongestLift.exercise.name} —{' '}
                    {insights.strongestLift.bestWeightKg} kg
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-yellow-400/20 bg-yellow-500/10 p-4 md:col-span-2">
                <p className="text-sm font-semibold text-yellow-300">
                  {insights.improvementMessage}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="mt-6 grid gap-4 md:grid-cols-4">
        {[
          { label: 'Total XP', value: xp },
          { label: 'Streak', value: streak },
          { label: 'Quests', value: totalQuests },
          { label: 'Exercises', value: totalExercises },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 shadow-lg shadow-blue-950/10 backdrop-blur transition hover:scale-[1.02] hover:border-yellow-400/30"
          >
            <p className="text-sm text-slate-400">{stat.label}</p>
            <h3 className="mt-2 text-2xl font-bold">{stat.value}</h3>
          </motion.div>
        ))}
      </section>

      <section className={`mt-6 ${cardStyle}`}>
        <h2 className="mb-4 text-xl font-bold">XP From Recent Quests</h2>

        {xpChartData.length === 0 ? (
          <p className="text-slate-400">No data yet.</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={xpChartData}>
                <XAxis dataKey="name" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip />
                <Bar dataKey="xp" fill="#facc15" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className={`mt-6 ${cardStyle}`}>
        <h2 className="mb-4 text-xl font-bold">Total Weight Lifted</h2>

        {volumeChartData.length === 0 ? (
          <p className="text-slate-400">No volume data yet.</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={volumeChartData}>
                <XAxis dataKey="name" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip />
                <Bar dataKey="volume" fill="#eab308" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className={`mt-6 ${cardStyle}`}>
        <h2 className="text-xl font-bold">Recent Completed Quests</h2>

        {completedWorkouts.length === 0 ? (
          <p className="mt-3 text-slate-400">No quests completed yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {completedWorkouts
              .slice()
              .reverse()
              .slice(0, 5)
              .map((workout) => (
                <motion.li
                  key={workout.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="rounded-xl border border-white/10 bg-white/5 p-3 text-slate-300"
                >
                  {workout.routineName}{workout.xpEarned !== undefined && ` — +${workout.xpEarned} XP`}
                </motion.li>
              ))}
          </ul>
        )}
      </section>
    </motion.div>
  )
}

export default Dashboard