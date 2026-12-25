import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Play, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import RestTimer, { RestSettings } from '../components/RestTimer.jsx'
import ExerciseModal from '../components/ExerciseModal.jsx'
import Button from '../components/ui/Button.jsx'
import Dialog from '../components/ui/Dialog.jsx'
import Feedback from '../components/ui/Feedback.jsx'
import Field from '../components/ui/Field.jsx'
import Icon from '../components/ui/Icon.jsx'
import { usePersistence, persistenceMessage } from '../persistence/appContext.js'
import { createEntityId } from '../persistence/completion.js'
import { workoutProgress, supportsSetLogging } from '../persistence/activeWorkout.js'

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const kg = value => `${number.format(value)} kg`
function asNumber(text) {
  const value = text?.trim()
  if (!value) return undefined
  return /^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(value) ? Number(value.replace(',', '.')) : NaN
}
const inputValue = value => value == null ? '' : String(value)

function SetFields({ draft, onChange, disabled }) {
  return <div className="workout-fields">
    <Field label="Reps" placeholder="Reps" type="text" inputMode="numeric" disabled={disabled}
      value={draft.reps} onChange={event => onChange({ ...draft, reps: event.target.value })} />
    <Field label="Load (kg)" placeholder="Weight (kg)" type="text" inputMode="decimal" disabled={disabled}
      value={draft.load} onChange={event => onChange({ ...draft, load: event.target.value })} />
  </div>
}

function TargetDialog({ entry, busy, onClose, onSave, children }) {
  const [base] = useState(() => entry.targets ?? entry.prescription ?? {})
  const [count, setCount] = useState(inputValue(base.setCount))
  const [draft, setDraft] = useState({ reps: inputValue(base.reps), load: inputValue(base.weightKg) })
  return <Dialog title="Edit session targets" onClose={onClose}>
    <form className="plan-layout" onSubmit={event => {
      event.preventDefault()
      const targets = Object.fromEntries(Object.entries({
        setCount: asNumber(count), reps: asNumber(draft.reps), weightKg: asNumber(draft.load),
      }).filter(([, value]) => value !== undefined))
      onSave({ base, targets })
    }}>
      <p className="gq-secondary">Leave any target blank. These changes apply only to this workout.</p>
      <Field label="Planned sets" type="text" inputMode="numeric" disabled={busy} value={count} onChange={event => setCount(event.target.value)} />
      <SetFields draft={draft} onChange={setDraft} disabled={busy} />
      {children}
      <Button type="submit" busy={busy}>Save targets</Button>
    </form>
  </Dialog>
}

function SetSubmit({ saving, editing, hasSets }) {
  const bar = useRef(null)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const element = bar.current
    function adjust() {
      const offset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      element.style.setProperty('--workout-viewport-inset', `${offset}px`)
    }
    adjust()
    viewport.addEventListener('resize', adjust)
    viewport.addEventListener('scroll', adjust)
    window.addEventListener('resize', adjust)
    return () => {
      viewport.removeEventListener('resize', adjust)
      viewport.removeEventListener('scroll', adjust)
      window.removeEventListener('resize', adjust)
    }
  }, [])

  return <div ref={bar} className="workout-log-action">
    <Button type="submit" busy={saving} busyLabel="Saving…" icon={editing ? Check : Plus}>
      {editing ? 'Save set' : hasSets ? 'Log another set' : 'Log set'}
    </Button>
  </div>
}

function Workspace({ session, saving, run, open, drafts, updateDraft }) {
  const form = useRef(null)
  const selected = Math.max(0, session.entries.findIndex(entry => entry.id === session.currentEntryId))
  const entry = session.entries[selected]
  if (!entry) return <Feedback tone="warning">No exercises are available in this active session. You can discard it below.</Feedback>
  const targets = entry.targets ?? entry.prescription ?? {}
  const sets = entry.observation.sets
  const progress = workoutProgress(session)
  const draft = drafts[entry.id] ?? { reps: inputValue(targets.reps), load: inputValue(targets.weightKg) }
  const supported = supportsSetLogging(entry)
  const select = index => run({ action: 'select', entryId: session.entries[index].id })

  async function log(event) {
    event.preventDefault()
    const setId = draft.setId ?? createEntityId()
    updateDraft(entry.id, { ...draft, setId })
    const result = await run({ action: 'log', entryId: entry.id, setId, base: draft.base,
      reps: asNumber(draft.reps), weightKg: asNumber(draft.load) })
    if (result?.ok) updateDraft(entry.id, null)
  }

  return <div className="workout-grid">
    <section className="plan-card workout-main" aria-labelledby="current-exercise">
      <div className="plan-header">
        <div>
          <p className="gq-meta">Exercise {selected + 1} of {session.entries.length}</p>
          <h2 className="gq-heading" id="current-exercise">{entry.exercise.name}</h2>
          <p className="gq-meta capitalize">{[entry.exercise.target, entry.exercise.equipment].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <div className="workout-target">
        <p className="gq-secondary">{targets.setCount === undefined ? 'Sets unspecified' : `${sets.length} of ${targets.setCount} planned sets`}
          {targets.reps !== undefined && ` · ${number.format(targets.reps)} target reps`}
          {targets.weightKg !== undefined && ` · ${kg(targets.weightKg)} target load`}</p>
      </div>
      {sets.length > 0 && <ol className="workout-sets" aria-label="Logged sets">
        {sets.map((set, index) => <li key={set.id}>
          <div><p className="gq-label"><Icon as={Check} /> Set {index + 1} logged</p>
            <p className="gq-meta">{number.format(set.reps)} reps · {set.load.kind === 'external' ? kg(set.load.kg) : 'Load unavailable'}</p></div>
          <div className="plan-actions">
            <Button variant="ghost" disabled={saving} label={`Edit set ${index + 1}`} onClick={() => {
              updateDraft(entry.id, { setId: set.id, base: set, reps: String(set.reps), load: inputValue(set.load.kg) })
              form.current?.querySelector('input')?.focus()
            }}>Edit</Button>
            <Button variant="ghost" disabled={saving} label={`Remove set ${index + 1}`} onClick={() => open({
              kind: 'remove', entry, set, number: index + 1,
            })}>Remove</Button>
          </div>
        </li>)}
      </ol>}
      {supported ? <form ref={form} className="workout-form" onSubmit={log}
        onKeyDown={event => { if (event.key === 'Enter' && event.repeat) event.preventDefault() }}>
        <h3 className="gq-card-title">{draft.base ? 'Edit logged set' : sets.length ? 'Next set' : 'First set'}</h3>
        <SetFields disabled={saving} draft={draft} onChange={value => updateDraft(entry.id, value)} />
        <div className="plan-actions">
          <SetSubmit saving={saving} editing={Boolean(draft.base)} hasSets={sets.length > 0} />
          {(draft.base || draft.setId) && <Button variant="secondary" onClick={() => updateDraft(entry.id, null)}>
            {draft.base ? 'Cancel edit' : 'Reset entry'}
          </Button>}
        </div>
        <p className="gq-meta">Use 0 kg for no external load. A set counts after you log it.</p>
      </form> : <Feedback tone="info">This movement uses time or distance. Skip it here to avoid recording invented reps.</Feedback>}
      <RestTimer key={session.id} session={session} saving={saving} run={run} open={open} />
      <div className="plan-actions">
        <Button variant="ghost" onClick={() => open({ kind: 'details', entry })}>More Info</Button>
        {supported && <Button variant="ghost" onClick={() => open({ kind: 'targets', entry })}>Edit targets</Button>}
      </div>
      <nav className="plan-actions" aria-label="Exercise navigation">
        <Button variant="secondary" icon={ChevronLeft} disabled={saving || selected === 0} onClick={() => select(selected - 1)}>Previous</Button>
        <Button variant="secondary" icon={ChevronRight} disabled={saving || selected === session.entries.length - 1} onClick={() => select(selected + 1)}>Next exercise</Button>
      </nav>
    </section>
    <aside className="plan-card workout-overview" aria-labelledby="session-overview">
      <h2 className="gq-heading" id="session-overview">Session overview</h2>
      <dl className="workout-metrics">
        <div><dt className="gq-meta">Logged sets</dt><dd>{number.format(progress.sets)}</dd></div>
        <div><dt className="gq-meta">Volume</dt><dd>{kg(progress.volumeKg)}</dd></div>
      </dl>
      <ol className="workout-exercises">
        {session.entries.map((item, index) => <li key={item.id}>
          <Button variant="ghost" disabled={saving} aria-current={index === selected ? 'step' : undefined}
            onClick={() => select(index)}>{index + 1}. {item.exercise.name}</Button>
          <span className="gq-meta">{item.observation.sets.length} logged</span>
        </li>)}
      </ol>
    </aside>
  </div>
}

export default function WorkoutLog() {
  const { view, store } = usePersistence()
  const [params] = useSearchParams()
  const active = view.state.activeSession
  const selected = view.state.routines.find(routine => routine.id === params.get('routine'))
  const routines = selected ? [selected] : view.state.routines
  const [dialog, setDialog] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [setNotice, setSetNotice] = useState(null)
  const [completed, setCompleted] = useState(null)
  const [drafts, setDrafts] = useState({})
  const [saving, setSaving] = useState(false)
  const pending = useRef(false)
  const startAttempt = useRef(null)
  const sessionDrafts = active ? drafts[active.id] ?? {} : {}

  function updateDraft(entryId, draft) {
    setDrafts(previous => ({ ...previous, [active.id]: { ...previous[active.id], [entryId]: draft } }))
  }

  function open(next) {
    setFeedback(null)
    setDialog({ ...next, sessionId: active.id, revision: view.revision })
  }

  async function run(input, revision = view.revision) {
    if (pending.current) return
    pending.current = true
    setSaving(true)
    setFeedback(null)
    const result = await store.activeWorkout(revision, { id: active?.id, ...input })
    if (result.ok) {
      if (input.action === 'log') {
        const count = result.state.activeSession.entries.find(entry => entry.id === input.entryId).observation.sets.length
        setSetNotice({ key: input.setId, message: input.base ? 'Set updated.' : `Set logged. ${count} sets for this exercise.` })
      }
      if (input.action === 'complete') setCompleted(result.session)
      if (input.action === 'discard') setFeedback({ ok: true, message: 'Workout discarded.' })
      if (input.action === 'complete' || input.action === 'discard' || input.action === 'start') setDrafts({})
      if (input.action === 'start') setCompleted(null)
      setDialog(null)
    } else {
      if (result.code === 'state-changed') {
        // Confirmation applies only to the reviewed revision. A retry requires reviewing it again.
        if (['complete', 'discard', 'remove'].includes(input.action)) setDialog(null)
      }
      setFeedback({ ok: false, message: persistenceMessage(result.code) })
    }
    pending.current = false
    setSaving(false)
    return result
  }

  function start(routineId) {
    if (startAttempt.current?.routineId !== routineId) startAttempt.current = { routineId, id: createEntityId() }
    void run({ action: 'start', ...startAttempt.current }).then(result => {
      if (result?.ok) startAttempt.current = null
    })
  }

  const visibleDialog = active?.id === dialog?.sessionId ? dialog : null
  const message = feedback && <Feedback tone={feedback.ok ? 'success' : 'error'}>{feedback.message}</Feedback>
  const progress = active && workoutProgress(active)
  const close = () => { if (!pending.current) setDialog(null) }

  return <div className="plan-layout workout-page">
    <header className="plan-header">
      <div>
        <p className="gq-meta workout-context">{active && <span className="workout-context-mark"><Brand compact /></span>}
          {active ? 'Active workout' : 'Train'}</p>
        <h1 className="gq-title">{active?.routineName ?? 'Workout Log'}</h1>
      </div>
      {active && <Link to="/" className="gq-button workout-leave" data-variant="ghost">
        <Icon as={ArrowLeft} /> Leave workout
      </Link>}
      {!active && selected && <Link to="/workout-log" className="gq-button" data-variant="secondary">All routines</Link>}
    </header>
    {!visibleDialog && message}
    <div className="sr-only" role="status">{setNotice && <span key={setNotice.key}>{setNotice.message}</span>}</div>
    {active ? <>
      {params.get('routine') && params.get('routine') !== active.routineId && (
        <Feedback tone="info">You have an active workout. Finish or discard it before starting another.</Feedback>
      )}
      <Workspace session={active} saving={saving} run={run} open={open} drafts={sessionDrafts} updateDraft={updateDraft} />
      <footer className="plan-actions plan-editor-footer">
        <Button disabled={saving} onClick={() => {
          if (!progress.sets) setFeedback({ ok: false, message: persistenceMessage('empty-workout') })
          else open({ kind: 'complete' })
        }}>Finish workout</Button>
        <Button variant="ghost" disabled={saving} onClick={() => open({ kind: 'discard' })}>Discard workout</Button>
      </footer>
    </> : <>
      {completed && <section className="plan-card workout-result" aria-labelledby="workout-completed">
        <h2 id="workout-completed" className="gq-heading"><Icon as={Check} /> Workout saved</h2>
        <p className="gq-secondary">{completed.routineName} · {kg(completed.volumeKg)} · +{completed.xpEarned} XP</p>
        <div><Link className="gq-button" data-variant="secondary" to="/history">View history</Link></div>
      </section>}
      <section className="plan-layout" aria-labelledby="choose-routine">
        <h2 id="choose-routine" className="gq-heading">Choose a routine</h2>
        {!routines.length && <p className="gq-secondary">Create a routine in Plans to start a workout.</p>}
        {routines.map(routine => <div key={routine.id} className="plan-card workout-start">
          <div><h3 className="gq-card-title">{routine.name}</h3>
            <p className="gq-meta">{routine.entries.length} {routine.entries.length === 1 ? 'exercise' : 'exercises'}</p></div>
          <Button icon={Play} busy={saving} disabled={!routine.entries.length} onClick={() => start(routine.id)}>Start workout</Button>
        </div>)}
      </section>
    </>}
    {visibleDialog?.kind === 'details' && (
      <ExerciseModal exercise={{ ...visibleDialog.entry.catalog, ...visibleDialog.entry.exercise }} onClose={close} />
    )}
    {visibleDialog?.kind === 'rest' && <RestSettings base={visibleDialog.base} busy={saving} onClose={close} onSave={run}>
      {message}
    </RestSettings>}
    {visibleDialog?.kind === 'targets' && <TargetDialog entry={visibleDialog.entry} busy={saving} onClose={close}
      onSave={input => run({ action: 'targets', entryId: visibleDialog.entry.id, ...input })}>
      {message}
    </TargetDialog>}
    {visibleDialog && ['complete', 'discard', 'remove'].includes(visibleDialog.kind) && (
      <Dialog title={visibleDialog.kind === 'complete' ? (progress.unfinished ? 'Finish partial workout?' : 'Finish workout?') :
        visibleDialog.kind === 'discard' ? 'Discard this workout?' : `Remove set ${visibleDialog.number}?`} onClose={close}>
        <div className="plan-layout">
          <p className="gq-secondary">{visibleDialog.kind === 'complete'
            ? `${progress.sets} logged sets will be saved. ${progress.unfinished ? `${progress.unfinished} exercise targets are unfinished. ` : ''}Only logged sets count.`
            : visibleDialog.kind === 'discard'
              ? 'The active session and its entered data will be discarded. Previous workouts stay available and no XP is awarded.'
              : 'This set will be removed from your active workout and its recorded volume.'}</p>
          {message}
          <div className="plan-actions">
            <Button variant="secondary" disabled={saving} onClick={close}>Cancel</Button>
            <Button busy={saving} busyLabel="Saving…" variant={visibleDialog.kind === 'complete' ? 'primary' : 'destructive'}
              onClick={() => run({
                action: visibleDialog.kind, id: visibleDialog.sessionId, entryId: visibleDialog.entry?.id,
                setId: visibleDialog.set?.id, base: visibleDialog.set,
              }, visibleDialog.revision)}>
              {visibleDialog.kind === 'complete' ? 'Save workout' : visibleDialog.kind === 'discard' ? 'Discard session' : 'Remove logged set'}
            </Button>
          </div>
        </div>
      </Dialog>
    )}
  </div>
}
