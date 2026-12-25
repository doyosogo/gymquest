import { useState } from 'react'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from '../components/ui/Button.jsx'
import Feedback from '../components/ui/Feedback.jsx'
import Field from '../components/ui/Field.jsx'
import Icon from '../components/ui/Icon.jsx'
import { usePersistence } from '../persistence/appContext.js'
import { HISTORY_PERIODS, filterWorkoutHistory, formatWorkoutDate, formatWorkoutNumber,
  formatWorkoutVolume, workoutPath, workoutStats } from '../utils/workoutHistory.js'

const PAGE_SIZE = 12

export default function History() {
  const { view } = usePersistence()
  const [params, setParams] = useSearchParams()
  const [limit, setLimit] = useState(PAGE_SIZE)
  const sessions = view.state.completedSessions
  const query = params.get('q') ?? ''
  const filter = params.get('period')
  const period = Object.hasOwn(HISTORY_PERIODS, filter) ? filter : 'all'
  const results = filterWorkoutHistory(sessions, { query, period })

  function update(nextQuery, nextPeriod) {
    const next = {}
    if (nextQuery) next.q = nextQuery
    if (nextPeriod !== 'all') next.period = nextPeriod
    setLimit(PAGE_SIZE)
    setParams(next, { replace: true })
  }

  return (
    <div className="plan-layout review-page">
      <header>
        <p className="gq-meta">Training log</p>
        <h1 className="gq-title">Workout History</h1>
        <p className="gq-secondary">Review your completed sessions and recorded sets.</p>
      </header>
      {!sessions.length ? <section className="plan-card plan-empty">
        <Icon as={CalendarDays} />
        <h2 className="gq-heading">No completed workouts yet</h2>
        <p className="gq-secondary">Start a routine and finish your first workout to add it here.</p>
        <Link to="/plans" className="gq-button" data-variant="primary">Browse Plans <Icon as={ArrowRight} /></Link>
      </section> : <>
        <section className="plan-card review-filters" aria-label="Filter workouts">
          <Field label="Search workouts" type="search" placeholder="Workout name" value={query}
            onChange={event => update(event.target.value, period)} />
          <div className="gq-field">
            <label className="gq-label" htmlFor="workout-period">Period</label>
            <select id="workout-period" className="gq-input" value={period} onChange={event => update(query, event.target.value)}>
              <option value="all">All time</option>
              <option value="week">Last 7 days</option>
              <option value="month">Last 30 days</option>
            </select>
          </div>
          <Button variant="ghost" disabled={!query && period === 'all'} onClick={() => update('', 'all')}>Clear filters</Button>
        </section>
        <p className="gq-meta" role="status">{results.length} matching {results.length === 1 ? 'workout' : 'workouts'}
          {results.length > limit && ` · Showing ${limit}`}</p>
        {results.length ? <ul className="review-history" aria-label="Completed workouts">
          {results.slice(0, limit).map(workout => {
            const stats = workoutStats(workout)
            return <li key={workout.id}>
              <Link to={workoutPath(workout.id)} className="review-history-link">
                <div>
                  <h2 className="gq-card-title">{workout.routineName}</h2>
                  <time dateTime={workout.completedAt} className="gq-meta">{formatWorkoutDate(workout.completedAt)}</time>
                </div>
                <p className="gq-meta">{stats.exercises === null ? 'Exercise count unavailable' : `${formatWorkoutNumber(stats.exercises)} ${stats.exercises === 1 ? 'exercise' : 'exercises'}`}
                  {stats.sets !== null && ` · ${formatWorkoutNumber(stats.sets)} logged ${stats.sets === 1 ? 'set' : 'sets'}`}</p>
                <span className="review-row-volume">{formatWorkoutVolume(stats.volumeKg)} <Icon as={ArrowRight} /></span>
              </Link>
            </li>
          })}
        </ul> : <Feedback tone="empty">{query.trim()
          ? 'No workouts match your search and filters.'
          : 'No workouts fall in the selected period.'}</Feedback>}
        {results.length > limit && <div><Button variant="secondary" onClick={() => setLimit(value => value + PAGE_SIZE)}>Show more workouts</Button></div>}
      </>}
    </div>
  )
}
