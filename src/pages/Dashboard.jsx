import { Link } from 'react-router-dom'
import { ArrowRight, ChartNoAxesColumnIncreasing, Dumbbell, History, Layers, Play, Trophy, Weight } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import WeeklyTrainingGoal from '../components/WeeklyTrainingGoal.jsx'
import Icon from '../components/ui/Icon.jsx'
import { usePersistence } from '../persistence/appContext.js'
import { workoutProgress } from '../persistence/activeWorkout.js'
import { getDashboardData } from '../utils/insightUtils.js'
import { levelProgress } from '../utils/questUtils.js'
import { workoutPath } from '../utils/workoutHistory.js'
import ridge from '../assets/dashboard-ridge.svg'

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const kg = value => `${number.format(value)} kg`
const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`

function TrainingAction({ routine, active }) {
  if (active) {
    const progress = workoutProgress(active)
    return <section className="dash-panel dash-routine" aria-labelledby="routine-heading">
      <p className="dash-eyebrow"><Icon as={Dumbbell} /> Workout in progress</p>
      <h2 id="routine-heading">{active.routineName}</h2>
      <p className="gq-secondary">{plural(progress.sets, 'logged set')} · {kg(progress.volumeKg)} recorded</p>
      <div className="dash-actions"><Link to="/workout-log" className="gq-button" data-variant="primary">
        <Icon as={Play} /> Resume workout
      </Link></div>
    </section>
  }
  return (
    <section className="dash-panel dash-routine" aria-labelledby="routine-heading">
      <p className="dash-eyebrow"><Icon as={Dumbbell} />{routine ? 'Suggested routine' : 'Your first routine'}</p>
      <h2 id="routine-heading">{routine?.name ?? 'Build your first routine'}</h2>
      {routine ? (
        <>
          <p className="gq-secondary">{plural(routine.entries.length, 'exercise')} · Most recently added plan</p>
          <p className="dash-preview">{routine.entries.slice(0, 3).map(entry => entry.exercise.name).join(' · ')}
            {routine.entries.length > 3 && ` · +${routine.entries.length - 3} more`}
          </p>
          <div className="dash-actions">
            <Link to={`/workout-log?routine=${encodeURIComponent(routine.id)}`} className="gq-button" data-variant="primary">
              <Icon as={Play} /> Open workout log
            </Link>
            <Link to="/plans" className="gq-button" data-variant="ghost">View Plans <Icon as={ArrowRight} /></Link>
          </div>
        </>
      ) : (
        <>
          <p className="gq-secondary">Choose exercises in Plans, save a routine, then log your workout.</p>
          <div className="dash-actions"><Link to="/create-workout" className="gq-button" data-variant="primary">Create routine <Icon as={ArrowRight} /></Link></div>
        </>
      )}
    </section>
  )
}

function PanelHeading({ id, icon, title, to, linkLabel }) {
  return (
    <div className="dash-heading">
      <h2 id={id}><Icon as={icon} />{title}</h2>
      {to && <Link className="dash-link" to={to}>{linkLabel} <Icon as={ArrowRight} /></Link>}
    </div>
  )
}

function SessionProgress({ sessions }) {
  const known = sessions.filter(session => session.volume !== null)
  return (
    <section className="dash-panel dash-report" aria-labelledby="training-progress">
      <PanelHeading id="training-progress" icon={ChartNoAxesColumnIncreasing} title="Training progress" />
      <p className="gq-meta">Recorded volume by session (kg){sessions.length > 1 && ` · last ${sessions.length}`}</p>
      {!known.length ? (
        <p className="dash-empty">{sessions.length ? 'Volume is unavailable for these sessions.' : 'Log a workout to see recorded volume here.'}</p>
      ) : known.length === 1 ? (
        <div className="dash-single">
          <strong className="gq-numeric">{kg(known[0].volume)}</strong>
          <p className="gq-meta">{known[0].name} · one session with recorded volume</p>
        </div>
      ) : (
        <div className="dash-chart" aria-hidden="true">
          <ResponsiveContainer>
            <BarChart data={sessions} accessibilityLayer={false} margin={{ left: 0, right: 4, top: 8, bottom: 0 }}>
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
              <YAxis width={48} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }}
                tickFormatter={value => new Intl.NumberFormat(undefined, { notation: 'compact' }).format(value)} />
              <Bar dataKey="volume" fill="var(--accent)" radius={[4, 4, 0, 0]} minPointSize={0} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      {sessions.length > 1 && known.length > 0 && (
        <details className="dash-chart-values">
          <summary>Session values (kg)</summary>
          <ul>{sessions.map(session => <li key={session.id}>{session.label} · {session.name} · {session.volume === null ? 'Volume unavailable' : kg(session.volume)}</li>)}</ul>
        </details>
      )}
    </section>
  )
}

function RecentWorkouts({ workouts }) {
  return (
    <section className="dash-panel dash-report" aria-labelledby="recent-workouts">
      <PanelHeading id="recent-workouts" icon={History} title="Recent workouts" to="/history" linkLabel="History" />
      {workouts.length ? <ul className="dash-list">
        {workouts.map(workout => (
          <li key={workout.id}>
            <div><Link className="review-recent-link" to={workoutPath(workout.id)}>{workout.routineName}</Link>
              <p className="gq-meta">
                <time dateTime={workout.completedAt}>{shortDate.format(new Date(workout.completedAt))}</time>
                {workout.exercisesCompleted != null && ` · ${plural(workout.exercisesCompleted, 'exercise')}`}
              </p>
            </div>
            <span className="dash-row-value gq-numeric">{workout.volumeKg == null ? 'Volume unavailable' : kg(workout.volumeKg)}</span>
          </li>
        ))}
      </ul> : <p className="dash-empty">Your completed workouts will appear here.</p>}
    </section>
  )
}

function RecordHighlights({ records }) {
  return (
    <section className="dash-panel dash-report" aria-labelledby="record-highlights">
      <PanelHeading id="record-highlights" icon={Trophy} title="Personal records" to="/records" linkLabel="Progress" />
      {records.length ? <ul className="dash-list">
        {records.map(record => (
          <li key={record.id}>
            <div><strong>{record.exercise.name}</strong>
              <p className="gq-meta">Max exercise volume · {kg(record.bestVolumeKg)}</p>
              {record.legacyNameKey !== undefined && <p className="gq-meta">Legacy identity unconfirmed</p>}
            </div>
            <div className="dash-row-value gq-numeric"><strong>{kg(record.bestWeightKg)}</strong><p className="gq-meta">Max load</p></div>
          </li>
        ))}
      </ul> : <p className="dash-empty">Log an exercise with a recorded load to build your records.</p>}
    </section>
  )
}

export default function Dashboard() {
  const { view } = usePersistence()
  const data = getDashboardData(view.state)
  const level = levelProgress(view.state.progression.xp)

  return (
    <div className="dash-overview">
      <header className="dash-hero">
        <img src={ridge} alt="" width="840" height="300" />
        <div>
          <p className="dash-eyebrow">Dashboard</p>
          <h1 className="gq-title">Ready to train.</h1>
          <p className="gq-secondary">Your routines and training progress.</p>
        </div>
      </header>

      <div className="dash-training">
        <TrainingAction routine={data.routine} active={view.state.activeSession} />
        <div className="dash-summary">
          <WeeklyTrainingGoal className="dash-panel" />
          <dl className="dash-metrics" aria-label="All-time training metrics">
            <div><dt><Icon as={Dumbbell} /> Workouts</dt><dd>{number.format(data.workoutCount)}</dd></div>
            <div><dt><Icon as={Weight} /> Recorded volume</dt><dd>{data.totalVolume === null ? (data.workoutCount ? 'Unavailable' : '—') : kg(data.totalVolume)}</dd></div>
            <div><dt><Icon as={Trophy} /> Records tracked</dt><dd>{number.format(view.state.progression.personalRecords.length)}</dd></div>
          </dl>
          {data.volumeCount > 0 && data.volumeCount < data.workoutCount && <p className="gq-meta">Volume recorded for {data.volumeCount} of {data.workoutCount} workouts.</p>}
        </div>
      </div>

      <div className="dash-reports">
        <SessionProgress sessions={data.progress} />
        <RecentWorkouts workouts={data.recent} />
        <RecordHighlights records={data.records} />
      </div>
      <section className="dash-mobile-level wide:hidden" aria-label="Training level">
        <Icon as={Layers} /><strong>Level {level.level}</strong>
        <span className="gq-meta gq-numeric">{level.current} / {level.target} XP</span>
        <Link to="/achievements" className="dash-link">Quests <Icon as={ArrowRight} /></Link>
      </section>
    </div>
  )
}
