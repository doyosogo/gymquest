import { ArrowLeft, ArrowRight, Check, Trophy } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import Feedback from '../components/ui/Feedback.jsx'
import Icon from '../components/ui/Icon.jsx'
import { usePersistence } from '../persistence/appContext.js'
import { levelProgress } from '../utils/questUtils.js'
import { observationMetrics } from '../persistence/model.js'
import { findWorkout, formatWorkoutDate, formatWorkoutNumber, formatWorkoutVolume,
  workoutPath, workoutStats } from '../utils/workoutHistory.js'

function ExerciseResult({ entry, index }) {
  const { exercise, observation } = entry
  return <li className="plan-card review-exercise">
    <header>
      <div>
        <p className="gq-meta">Exercise {index + 1}</p>
        <h3 className="gq-card-title">{exercise.name}</h3>
        {[exercise.target, exercise.equipment].some(Boolean) &&
          <p className="gq-meta capitalize">{[exercise.target, exercise.equipment].filter(Boolean).join(' · ')}</p>}
      </div>
      <p className="review-entry-volume">{formatWorkoutVolume(observationMetrics(observation).volumeKg)}</p>
    </header>
    {observation.kind === 'individual-sets' ? (
      <table className="review-sets">
        <caption className="sr-only">Logged sets for {exercise.name}</caption>
        <thead><tr><th scope="col">Set</th><th scope="col">Reps</th><th scope="col">External load</th></tr></thead>
        <tbody>{observation.sets.map((set, row) => <tr key={set.id}>
          <th scope="row">{row + 1}</th><td>{formatWorkoutNumber(set.reps)}</td>
          <td>{set.load.kind === 'external' ? formatWorkoutVolume(set.load.kg) : set.load.kind === 'bodyweight' ? 'Bodyweight' : 'Unavailable'}</td>
        </tr>)}</tbody>
      </table>
    ) : <p className="review-aggregate">
      {formatWorkoutNumber(observation.setCount)} sets × {formatWorkoutNumber(observation.reps)} reps × {formatWorkoutVolume(observation.weightKg)}
    </p>}
  </li>
}

export default function WorkoutReview({ summary = false }) {
  const { view } = usePersistence()
  const { sessionId } = useParams()
  const { state } = useLocation()
  const workout = findWorkout(view.state.completedSessions, sessionId)
  if (!workout) return <div className="plan-layout review-page">
    <h1 className="gq-title">Workout unavailable</h1>
    <Feedback tone="empty">This workout could not be found in training history on this device.</Feedback>
    <div><Link to="/history" className="gq-button" data-variant="secondary">Back to history</Link></div>
  </div>

  const stats = workoutStats(workout)
  const context = summary && state?.sessionId === workout.id ? state : null
  const partial = (context?.unfinished ?? 0) > 0 || (workout.exercisesCompleted !== undefined &&
    workout.totalExercises !== undefined && workout.exercisesCompleted < workout.totalExercises)
  const metrics = [
    [workout.exercisesCompleted === undefined ? 'Exercises recorded' : 'Exercises performed', stats.exercises === null ? 'Unavailable' : formatWorkoutNumber(stats.exercises)],
    ...(stats.sets === null ? [] : [['Logged sets', formatWorkoutNumber(stats.sets)]]),
    ['Recorded volume', formatWorkoutVolume(stats.volumeKg)],
    ...(stats.xp === null ? [] : [['XP earned', `+${formatWorkoutNumber(stats.xp)} XP`]]),
  ]

  return <div className="plan-layout review-page">
    <header className={summary ? 'plan-card review-hero' : 'review-detail-header'}>
      <p className="review-eyebrow">{summary ? <><Icon as={Check} /> Workout saved</> : 'Workout details'}</p>
      <h1 className="gq-title">{workout.routineName}</h1>
      <time className="gq-meta" dateTime={workout.completedAt}>{formatWorkoutDate(workout.completedAt)}</time>
      {partial && <p className="gq-secondary">Partial workout · {context?.unfinished
        ? `${context.unfinished} unfinished exercise targets` : `${stats.exercises} of ${workout.totalExercises} exercises performed`}</p>}
    </header>
    <dl className="review-metrics" aria-label="Session statistics">{metrics.map(([label, value]) =>
      <div key={label}><dt className="gq-meta">{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {summary && stats.xp !== null && (
      <p className="gq-meta">Current level {formatWorkoutNumber(levelProgress(view.state.progression.xp).level)} ·{' '}
        <Link to="/achievements" className="dash-link">View Quests</Link>
      </p>
    )}
    <nav aria-label="Workout review" className="plan-actions review-actions">
        {summary ? <>
          <Link to="/" className="gq-button" data-variant="primary">Return to Dashboard <Icon as={ArrowRight} /></Link>
          <Link to={workoutPath(workout.id)} className="gq-button" data-variant="secondary">View workout details</Link>
          <Link to="/history" className="gq-button" data-variant="ghost">View history</Link>
        </> : <>
          <Link to="/history" className="gq-button" data-variant="secondary"><Icon as={ArrowLeft} /> Back to history</Link>
          <Link to="/" className="gq-button" data-variant="ghost">Dashboard</Link>
        </>}
    </nav>
    {context?.records?.length > 0 && <section className="plan-card review-records" aria-labelledby="new-records">
      <h2 className="gq-heading" id="new-records"><Icon as={Trophy} /> New personal records</h2>
      <ul>{context.records.map(record => <li key={record.id}>
        <strong>{record.name}</strong>
        <p className="gq-meta">{[
          record.weightKg === undefined ? null : `Max load ${formatWorkoutVolume(record.weightKg)}`,
          record.volumeKg === undefined ? null : `Max exercise volume ${formatWorkoutVolume(record.volumeKg)}`,
        ].filter(Boolean).join(' · ')}</p>
      </li>)}</ul>
    </section>}
    <section className="plan-layout" aria-labelledby="workout-observations">
      <div><h2 className="gq-heading" id="workout-observations">Exercise results</h2>
        {workout.source !== 'recorded' && <p className="gq-meta">Aggregate workout · totals recorded per exercise</p>}</div>
      {workout.entries.length ? <ol className="review-exercises">{workout.entries.map((entry, index) =>
        <ExerciseResult key={entry.id} entry={entry} index={index} />)}</ol>
        : <Feedback tone="empty">No exercise observations were saved with this workout.</Feedback>}
    </section>
  </div>
}
