import { useCallback, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Search } from 'lucide-react'
import { Link, useBeforeUnload, useBlocker, useNavigate, useParams } from 'react-router-dom'
import Button from '../components/ui/Button.jsx'
import Dialog from '../components/ui/Dialog.jsx'
import Field from '../components/ui/Field.jsx'
import Feedback from '../components/ui/Feedback.jsx'
import { searchExercises } from '../data/exercises.js'
import { usePersistence, persistenceMessage } from '../persistence/appContext.js'
import { moveRoutineEntry, routineEntry, sameRoutine } from '../persistence/appOperations.js'
import { prescriptionIsValid } from '../persistence/model.js'
import { createEntityId } from '../persistence/completion.js'
import ExerciseModal from '../components/ExerciseModal'

const fields = [
  { key: 'setCount', label: 'Sets', min: 1, step: 1 },
  { key: 'reps', label: 'Reps', min: 1, step: 1 },
  { key: 'weightKg', label: 'Load (kg)', min: 0, step: 'any' },
]

function draftEntries(routine) {
  return (routine?.entries ?? []).map(entry => ({
    ...entry, prescription: Object.fromEntries(fields.map(({ key }) => [key, String(entry.prescription?.[key] ?? '')])),
  }))
}

function plannedEntry({ prescription: draft, ...entry }) {
  const prescription = Object.fromEntries(fields.flatMap(({ key }) => {
    const value = draft[key].trim()
    return value === '' ? [] : [[key, Number(value)]]
  }))
  return Object.keys(prescription).length ? { ...entry, prescription } : entry
}

function ExercisePicker({ onAdd, entries, saving, onDetails }) {
  const [query, setQuery] = useState('')
  const [submitted, setSubmitted] = useState(null)
  const results = submitted === null ? [] : searchExercises(submitted)
  return (
    <section className="plan-card plan-picker" aria-labelledby="exercise-search-title">
      <h2 id="exercise-search-title" className="gq-heading">Add exercises</h2>
      <form className="plan-search" onSubmit={event => { event.preventDefault(); setSubmitted(query) }}>
        <Field id="routine-exercise-search" label="Search exercises" type="search" placeholder="Search exercise (e.g. bench press)"
          value={query} onChange={event => setQuery(event.target.value)} />
        <Button type="submit" variant="secondary" icon={Search}>Search</Button>
      </form>
      {submitted !== null && !results.length && <Feedback tone="empty">
        {submitted.trim() ? 'No exercises found. Try another name.' : 'Enter an exercise name to search the catalog.'}
      </Feedback>}
      <ul className="plan-results">
        {results.map(exercise => {
          const selected = entries.filter(entry => entry.exercise.exerciseId === exercise.id).length
          return <li key={exercise.id}>
            <h3 className="gq-card-title">{exercise.name}</h3>
            <p className="gq-meta capitalize">{exercise.target} · {exercise.equipment}{selected > 0 && ` · Added ${selected}`}</p>
            <div className="plan-actions">
              <Button variant="ghost" onClick={() => onDetails(exercise)}>More Info</Button>
              <Button variant="secondary" icon={Plus} disabled={saving} onClick={() => {
                onAdd(exercise)
                setQuery('')
                setSubmitted(null)
                document.getElementById('routine-exercise-search')?.focus()
              }}>Add</Button>
            </div>
          </li>
        })}
      </ul>
    </section>
  )
}

export default function CreateWorkout() {
  const { routineId } = useParams()
  const { view, store } = usePersistence()
  const navigate = useNavigate()
  const current = view.state.routines.find(routine => routine.id === routineId)
  const [base] = useState(() => current)
  const [name, setName] = useState(() => base?.name ?? '')
  const [entries, setEntries] = useState(() => draftEntries(base))
  const [selected, setSelected] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const allowExit = useRef(false)
  const newId = useRef(null)
  const dirty = name !== (base?.name ?? '') || !sameRoutine(entries, draftEntries(base))
  const stale = Boolean(base && !sameRoutine(base, current))
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    dirty && !allowExit.current && currentLocation.key !== nextLocation.key)
  useBeforeUnload(useCallback(event => {
    if (dirty && !allowExit.current) {
      event.preventDefault()
      event.returnValue = ''
    }
  }, [dirty]))

  async function save() {
    if (pending.current || stale) return
    if (!name.trim() || entries.length === 0) {
      setError('Enter a routine name and add at least one exercise.')
      return
    }
    const normalized = entries.map(plannedEntry)
    if (normalized.some(entry => entry.prescription && !prescriptionIsValid(entry.prescription))) {
      setError('Use positive whole numbers for sets and reps, and zero or more for load. You can leave fields blank.')
      return
    }
    pending.current = true
    setSaving(true)
    setError('')
    newId.current ??= createEntityId()
    const result = await store.changeRoutine(view.revision, {
      id: base?.id ?? newId.current, base, name, entries: normalized,
    })
    pending.current = false
    setSaving(false)
    if (result.ok) {
      allowExit.current = true
      navigate('/plans', { replace: true })
    } else {
      setError(persistenceMessage(result.code))
    }
  }

  if (routineId && !base) return <div className="plan-layout">
    <h1 className="gq-title">Routine unavailable</h1>
    <p className="gq-secondary">This routine may have been deleted.</p>
    <Link to="/plans" className="gq-button" data-variant="secondary">Back to Plans</Link>
  </div>

  return (
    <div className="plan-layout">
      <header className="plan-header">
        <div>
          <h1 className="gq-title">{base ? 'Edit routine' : 'New routine'}</h1>
          <p className="gq-secondary">Choose exercises and add optional training targets.</p>
        </div>
        <Button variant="secondary" icon={Plus} onClick={() => document.getElementById('routine-exercise-search').focus()}>
          Find exercises
        </Button>
      </header>
      {stale && <Feedback tone="error">{persistenceMessage('routine-changed')}</Feedback>}
      <div className="plan-editor">
        <div className="plan-layout">
          <div className="plan-card">
            <Field label="Routine name" placeholder="Workout name (e.g. Upper Body A)" value={name}
              disabled={saving} onChange={event => setName(event.target.value)} />
          </div>
          <section aria-labelledby="routine-exercises" className="plan-layout">
            <div><h2 id="routine-exercises" className="gq-heading">Routine exercises</h2>
              <p className="gq-meta">Leave targets blank to keep them unspecified. Load is external weight.</p></div>
            {!entries.length && <p className="gq-secondary">Add exercises from the catalog.</p>}
            <ol className="plan-layout">
              {entries.map((entry, index) => (
                <li className="plan-card" key={entry.id}>
                  <div className="plan-entry-heading">
                    <div><h3 className="gq-card-title">{index + 1}. {entry.exercise.name}</h3>
                      <p className="gq-meta capitalize">{[entry.exercise.target, entry.exercise.equipment].filter(Boolean).join(' · ')}</p></div>
                    <div className="plan-actions">
                      <Button variant="ghost" iconOnly icon={ArrowUp} label={`Move ${entry.exercise.name} up`} disabled={saving || index === 0}
                        onClick={() => setEntries(items => moveRoutineEntry(items, index, -1))} />
                      <Button variant="ghost" iconOnly icon={ArrowDown} label={`Move ${entry.exercise.name} down`} disabled={saving || index === entries.length - 1}
                        onClick={() => setEntries(items => moveRoutineEntry(items, index, 1))} />
                    </div>
                  </div>
                  <div className="plan-targets">
                    {fields.map(({ key, label, min, step }) => <Field key={key} label={label} type="number"
                      placeholder={label} min={min} step={step} disabled={saving}
                      inputMode={key === 'weightKg' ? 'decimal' : 'numeric'} value={entry.prescription[key]}
                      onChange={event => {
                        const value = event.target.value
                        setEntries(items => items.map(item => item.id === entry.id
                          ? { ...item, prescription: { ...item.prescription, [key]: value } } : item))
                      }} />)}
                  </div>
                  <div className="plan-actions">
                    <Button variant="ghost" label={`Details for ${entry.exercise.name}`}
                      onClick={() => setSelected({ ...entry.exercise, ...entry.catalog })}>Details</Button>
                    <Button variant="ghost" label={`Remove ${entry.exercise.name}`} disabled={saving}
                      onClick={() => setEntries(items => items.filter(item => item.id !== entry.id))}>Remove</Button>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <ExercisePicker entries={entries} saving={saving} onDetails={setSelected}
          onAdd={exercise => setEntries(items => [...items, ...draftEntries({ entries: [routineEntry(exercise, createEntityId())] })])} />
      </div>
      {error && <Feedback tone="error">{error}</Feedback>}
      <footer className="plan-actions plan-editor-footer">
        <Button busy={saving} disabled={stale} busyLabel="Saving…" onClick={save}>Save routine</Button>
        <Link to="/plans" className="gq-button" data-variant="secondary">Cancel</Link>
      </footer>
      {selected && <ExerciseModal exercise={selected} onClose={() => setSelected(null)} />}
      {blocker.state === 'blocked' && <Dialog title="Discard unsaved changes?" onClose={() => blocker.reset()}>
        <div className="plan-layout">
          <p className="gq-secondary">Leave this editor and discard changes to this routine.</p>
          <div className="plan-actions">
            <Button variant="secondary" onClick={() => blocker.reset()}>Keep editing</Button>
            <Button variant="destructive" onClick={() => blocker.proceed()}>Discard changes</Button>
          </div>
        </div>
      </Dialog>}
    </div>
  )
}
