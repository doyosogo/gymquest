import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'

function Home() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-8"
    >
      <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-8 shadow-xl shadow-blue-950/20 backdrop-blur">
        <p className="text-sm uppercase tracking-widest text-yellow-400">
          GymQuest MVP
        </p>

        <h1 className="mt-3 text-5xl font-bold">
          Turn your workouts into RPG quests.
        </h1>

        <p className="mt-4 max-w-2xl text-slate-300">
          Create workout plans, log sets and weights, earn XP, unlock
          achievements, track personal records, and level up your training.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/create-workout"
            className="rounded-lg bg-yellow-500 px-5 py-3 font-semibold text-slate-950 hover:bg-yellow-400"
          >
            Start Training
          </Link>

          <Link
            to="/dashboard"
            className="rounded-lg border border-white/10 bg-white/5 px-5 py-3 font-semibold hover:bg-white/10"
          >
            View Dashboard
          </Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          ['⚔️', 'Quest System', 'Complete workouts as quests.'],
          ['🏆', 'Achievements', 'Unlock milestones and badges.'],
          ['📈', 'Analytics', 'Track XP, volume, and records.'],
          ['🔥', 'Streaks', 'Build consistency over time.'],
        ].map(([icon, title, text]) => (
          <div
            key={title}
            className="rounded-2xl border border-white/10 bg-slate-900/70 p-5 backdrop-blur"
          >
            <p className="text-3xl">{icon}</p>
            <h2 className="mt-3 text-lg font-bold">{title}</h2>
            <p className="mt-2 text-sm text-slate-400">{text}</p>
          </div>
        ))}
      </section>

      <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-8 backdrop-blur">
        <h2 className="text-2xl font-bold">How to use GymQuest</h2>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ['1', 'Create Workout', 'Search the built-in exercise catalog and build your workout plan.'],
            ['2', 'Log Quest', 'Enter sets, reps, and weight after training.'],
            ['3', 'Level Up', 'Earn XP, unlock PRs, complete weekly quests, and review progress.'],
          ].map(([step, title, text]) => (
            <div
              key={step}
              className="rounded-2xl border border-white/10 bg-white/5 p-5"
            >
              <p className="text-sm text-yellow-400">Step {step}</p>
              <h3 className="mt-2 text-xl font-bold">{title}</h3>
              <p className="mt-2 text-sm text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </motion.div>
  )
}

export default Home