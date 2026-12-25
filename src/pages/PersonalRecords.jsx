import { useMemo, useState } from 'react'
import { ChartNoAxesColumnIncreasing, Dumbbell, Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import Button from '../components/ui/Button.jsx'
import Feedback from '../components/ui/Feedback.jsx'
import Field from '../components/ui/Field.jsx'
import Icon from '../components/ui/Icon.jsx'
import { usePersistence } from '../persistence/appContext.js'
import {
  DAILY_CHART_LIMIT, PROGRESS_PERIODS, chronologicalSessions, exercisePerformance, indexExercisePerformance,
  matchesProgressName, progressWindow, searchPersonalRecords, summariseProgress,
} from '../utils/progressAnalytics.js'
import { formatWorkoutDate, formatWorkoutNumber, formatWorkoutVolume, workoutPath } from '../utils/workoutHistory.js'

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })
const count = value => value === null ? 'Unavailable' : formatWorkoutNumber(value)
const pointLimit = data => data.slice(-DAILY_CHART_LIMIT)
const plural = (value, noun) => `${value} ${noun}${value === 1 ? '' : 's'}`
const dateLabel = date => shortDate.format(new Date(date))

function focusExerciseInsights() {
  const section = document.getElementById('exercise-performance')
  section.focus({ preventScroll: true })
  section.scrollIntoView()
}

function Metrics({ items, label }) {
  return <dl className="progress-metrics" aria-label={label}>
    {items.map(item => <div key={item.label}>
      <dt className="gq-meta">{item.label}</dt>
      <dd>{item.value}</dd>
      {item.note && <p className="gq-meta">{item.note}</p>}
    </div>)}
  </dl>
}

function Plot({ points, field, line = false, whole = false }) {
  const Chart = line ? LineChart : BarChart
  return <div className="progress-plot" aria-hidden="true">
    <ResponsiveContainer>
      <Chart data={points} accessibilityLayer={false} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={24}
          tick={{ fill: 'var(--muted)', fontSize: 11 }} />
        <YAxis width={46} axisLine={false} tickLine={false} allowDecimals={!whole}
          tick={{ fill: 'var(--muted)', fontSize: 11 }} tickFormatter={value => compact.format(value)} />
        {line ? <Line dataKey={field} stroke="var(--accent)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
          : <Bar dataKey={field} fill={whole ? 'var(--muted)' : 'var(--accent)'} radius={[3, 3, 0, 0]} isAnimationActive={false} />}
      </Chart>
    </ResponsiveContainer>
  </div>
}

function OverviewCharts({ overview, period }) {
  const { daily, weeks } = overview
  const points = pointLimit(daily).map(point => ({ ...point, label: dateLabel(point.date) }))
  const known = points.filter(point => point.volumeKg !== null)
  return <div className="progress-chart-grid">
    <section className="plan-card" aria-labelledby="volume-heading">
      <div><h2 className="gq-heading" id="volume-heading">Training volume</h2>
        <p className="gq-meta">Recorded external-load volume by training date (kg){daily.length > points.length && ` · Latest ${points.length} training dates`}</p></div>
      {known.length > 1 ? <Plot points={points} field="volumeKg" />
        : <p className="progress-chart-note">{known.length
          ? `${formatWorkoutDate(known[0].date)} · ${formatWorkoutVolume(known[0].volumeKg)}`
          : 'No recorded volume in this period.'}</p>}
      {overview.volumeSessions < overview.workouts && <p className="gq-meta">
        Volume unavailable for {plural(overview.workouts - overview.volumeSessions, 'workout')}. Missing values are excluded.
      </p>}
      {overview.incompleteVolumeSessions > 0 && <p className="gq-meta">
        {overview.incompleteVolumeSessions} workouts include sets with unknown loads. Only their known external volume is included.
      </p>}
      {points.length > 0 && <details className="progress-values">
        <summary>Volume values by date</summary>
        <ul>{points.map(point => <li key={point.date}>{formatWorkoutDate(point.date)} · {formatWorkoutVolume(point.volumeKg)}
          {point.missing > 0 && ` · ${plural(point.missing, 'workout')} without volume`}</li>)}</ul>
      </details>}
    </section>
    <section className="plan-card" aria-labelledby="consistency-heading">
      <div><h2 className="gq-heading" id="consistency-heading">Training consistency</h2>
        <p className="gq-meta">Unique training days per week, starting Monday
          {period === 0 && ' · Up to 13 weeks through the last training date'}</p></div>
      {weeks.length > 1 ? <Plot points={weeks.map(week => ({ ...week, label: dateLabel(week.date) }))} field="days" whole />
        : <p className="progress-chart-note">{weeks.length ? `${plural(weeks[0].days, 'training day')} in the recorded week.` : 'No training dates in this period.'}</p>}
      {weeks.length > 0 && <details className="progress-values">
        <summary>Training days by week</summary>
        <ul>{weeks.map(week => <li key={week.date}>Week of {formatWorkoutDate(week.date)} · {plural(week.days, 'training day')}</li>)}</ul>
      </details>}
    </section>
  </div>
}

function ExerciseInsights({ exercises, selected, setSelected, window, search, setSearch }) {
  const options = exercises.filter(exercise => matchesProgressName(exercise.label, search))
  const exercise = options.find(item => item.key === selected) ?? (!selected ? options[0] : null)
  const { sessions, latest, maxWeightKg } = exercisePerformance(exercise, window)
  const points = sessions.slice(-DAILY_CHART_LIMIT).map(point => ({ ...point, label: dateLabel(point.date) }))
  const loadPoints = points.filter(point => point.weightKg !== null)
  const volumePoints = points.filter(point => point.volumeKg !== null)
  const chart = (title, values, field, line) => <div className="plan-card progress-exercise-chart">
    <h4 className="gq-card-title">{title}</h4>
    {values.length > 1 ? <Plot points={points} field={field} line={line} />
      : <p className="progress-chart-note">{values.length
        ? `${dateLabel(values[0].date)} · ${formatWorkoutVolume(values[0][field])}`
        : 'No recorded value in the selected period.'}</p>}
  </div>

  return <section className="plan-layout" id="exercise-performance" tabIndex={-1} aria-labelledby="exercise-heading">
    <div><h2 className="gq-heading" id="exercise-heading">Exercise performance</h2>
      <p className="gq-secondary">Compare recorded load and volume for one exercise across sessions.</p></div>
    {exercises.length ? <div className="plan-card progress-pickers">
      <Field label="Search exercises" placeholder="Exercise name" type="search" value={search}
        onChange={event => { setSearch(event.target.value); setSelected('') }} />
      <div className="gq-field">
        <label className="gq-label" htmlFor="progress-exercise">Recorded exercise</label>
        <select id="progress-exercise" className="gq-input" disabled={!options.length} value={exercise?.key ?? ''}
          onChange={event => setSelected(event.target.value)}>
          {!options.length && <option value="">No matching exercises</option>}
          {options.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select>
      </div>
    </div> : <Feedback tone="empty">Exercise insights appear once a workout has saved exercise observations.</Feedback>}
    {exercises.length > 0 && !options.length && <Feedback tone="empty">No exercises match your search.</Feedback>}
    {exercise && <>
      <div>
        <h3 className="gq-card-title">{exercise.name}</h3>
        {!exercise.identity && <p className="gq-meta">Unresolved historical entry · {exercise.detail}. Kept separate from other observations.</p>}
      </div>
      {!latest ? <Feedback tone="empty">No observations for this exercise in the selected period.</Feedback> : <>
        <Metrics label="Exercise statistics" items={[
          { label: 'Recorded sessions', value: count(sessions.length) },
          { label: 'Maximum load in period', value: formatWorkoutVolume(maxWeightKg) },
          { label: 'Latest session max load', value: formatWorkoutVolume(latest.weightKg), note: formatWorkoutDate(latest.date) },
          { label: 'Latest session volume', value: formatWorkoutVolume(latest.volumeKg) },
        ]} />
        {points.some(point => point.weightKg === null || point.volumeKg === null) && <p className="gq-meta">
          Unavailable measurements are left blank in the charts.
        </p>}
        {sessions.length > points.length && <p className="gq-meta">Charts show the latest {points.length} matching sessions.</p>}
        <div className="progress-chart-grid">
          {chart('Maximum external load per session (kg)', loadPoints, 'weightKg', true)}
          {chart('Exercise volume per session (kg)', volumePoints, 'volumeKg', false)}
        </div>
        <details className="progress-values">
          <summary>Exercise values by session</summary>
          <ul>{points.map(point => <li key={point.id}>
            <Link className="review-recent-link" to={workoutPath(point.id)}>{formatWorkoutDate(point.date)} · {point.routineName}</Link>
            {' · '}{formatWorkoutVolume(point.weightKg)} max load · {formatWorkoutVolume(point.volumeKg)} volume
          </li>)}</ul>
        </details>
      </>}
    </>}
  </section>
}

function Records({ records, onSelect, exerciseKeys }) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(12)
  const matches = useMemo(() => searchPersonalRecords(records, query), [records, query])
  return <section className="plan-layout" id="personal-records" aria-labelledby="records-heading">
    <div>
      <h2 className="gq-heading" id="records-heading">Personal Records</h2>
      <p className="gq-secondary">All-time saved records. The overview period does not change these values.</p>
    </div>
    {records.length ? <>
      <Field label="Search records" placeholder="Record exercise name" type="search" value={query}
        onChange={event => { setQuery(event.target.value); setLimit(12) }} />
      <p className="gq-meta" role="status">{matches.length} matching {matches.length === 1 ? 'record' : 'records'}</p>
      {matches.length ? <ul className="progress-records">
        {matches.slice(0, limit).map(record => {
          const key = `identified:${record.exercise.exerciseId}`
          const unresolved = record.legacyNameKey !== undefined || !record.exercise.exerciseId
          return <li key={record.id} className="plan-card">
            <div><h3 className="gq-card-title">{record.exercise.name}</h3>
              {unresolved && <p className="gq-meta">Legacy record · exercise identity unconfirmed</p>}</div>
            <dl>
              <div><dt className="gq-meta">Maximum external weight</dt><dd>{formatWorkoutVolume(record.bestWeightKg)}</dd></div>
              <div><dt className="gq-meta">Maximum exercise-entry volume</dt><dd>{formatWorkoutVolume(record.bestVolumeKg)}</dd></div>
            </dl>
            {!unresolved && exerciseKeys.has(key) && <Button variant="ghost" className="progress-record-action"
              label={`See exercise performance for ${record.exercise.name}`} onClick={() => onSelect(key)}>See exercise performance</Button>}
          </li>
        })}
      </ul> : <Feedback tone="empty">No personal records match your search.</Feedback>}
      {matches.length > limit && <div><Button variant="secondary" onClick={() => setLimit(value => value + 12)}>Show more records</Button></div>}
    </> : <Feedback tone="empty">No saved personal records yet.</Feedback>}
  </section>
}

export default function PersonalRecords() {
  const { view } = usePersistence()
  const { completedSessions, progression } = view.state
  const [period, setPeriod] = useState(30)
  const [selected, setSelected] = useState('')
  const [search, setSearch] = useState('')
  const sessions = useMemo(() => chronologicalSessions(completedSessions), [completedSessions])
  const exercises = useMemo(() => indexExercisePerformance(sessions), [sessions])
  const exerciseKeys = useMemo(() => new Set(exercises.map(exercise => exercise.key)), [exercises])
  const { window, overview } = useMemo(() => {
    const now = new Date()
    const window = progressWindow(period, now)
    return { window, overview: summariseProgress(sessions, window, now) }
  }, [period, sessions])
  return <div className="plan-layout progress-page">
    <header className="plan-header">
      <div><p className="gq-meta">Training insights</p><h1 className="gq-title">Progress</h1>
        <p className="gq-secondary hidden tablet:block">Review training consistency and recorded workload.</p></div>
      <Button variant="secondary" icon={Target} label="Exercise insights" onClick={focusExerciseInsights}>Exercises</Button>
    </header>
    <section className="plan-layout" aria-labelledby="overview-heading">
      <div className="plan-header">
        <h2 className="gq-heading progress-overview-heading" id="overview-heading"><Icon as={ChartNoAxesColumnIncreasing} /> Training overview</h2>
        <div className="gq-field progress-period">
          <label className="gq-label" htmlFor="progress-period">Training period</label>
          <select id="progress-period" className="gq-input" value={period} onChange={event => setPeriod(Number(event.target.value))}>
            {PROGRESS_PERIODS.map(item => <option key={item.days} value={item.days}>{item.label}</option>)}
          </select>
        </div>
      </div>
      <Metrics label="Period statistics" items={[
        { label: 'Completed workouts', value: count(overview.workouts) },
        { label: 'Training days', value: count(overview.trainingDays) },
        { label: 'Recorded volume', value: formatWorkoutVolume(overview.volumeKg),
          note: overview.workouts ? `${overview.volumeSessions} of ${overview.workouts} workouts` : undefined },
        { label: 'Individual logged sets', value: count(overview.workouts ? overview.loggedSets : 0),
          note: overview.workouts ? `Individual sets in ${overview.individualSessions} of ${overview.workouts} workouts` : undefined },
      ]} />
      {overview.workouts ? <OverviewCharts overview={overview} period={period} /> : <section className="plan-card plan-empty">
        <Icon as={Dumbbell} />
        <h3 className="gq-heading">{completedSessions.length ? 'No workouts in this period' : 'No completed training yet'}</h3>
        <p className="gq-secondary">{completedSessions.length ? 'Choose a wider period to see earlier sessions.' : 'Complete a workout to see your training activity here.'}</p>
        <Link to={completedSessions.length ? '/history' : '/plans'} className="gq-button" data-variant="secondary">
          {completedSessions.length ? 'View workout history' : 'Browse Plans'}
        </Link>
      </section>}
    </section>
    <ExerciseInsights exercises={exercises} selected={selected} setSelected={setSelected} window={window}
      search={search} setSearch={setSearch} />
    <Records records={progression.personalRecords} exerciseKeys={exerciseKeys} onSelect={key => { setSearch(''); setSelected(key); focusExerciseInsights() }} />
  </div>
}
