import { useRef, useState } from 'react'
import { ClipboardList, Play, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../components/ui/Button.jsx'
import Dialog from '../components/ui/Dialog.jsx'
import Feedback from '../components/ui/Feedback.jsx'
import Icon from '../components/ui/Icon.jsx'
import { persistenceMessage, usePersistence } from '../persistence/appContext.js'
import { createEntityId } from '../persistence/completion.js'

export default function Plans() {
  const { view, store } = usePersistence()
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const pending = useRef(false)
  const heading = useRef(null)

  async function change(action, base) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setFeedback(null)
    setDeleteError('')
    const result = await store.changeRoutine(view.revision, {
      action, base, id: action === 'duplicate' ? createEntityId() : base.id,
    })
    if (result.ok) {
      setFeedback({ ok: true, text: action === 'delete' ? 'Routine deleted.' : 'Routine duplicated.' })
      if (action === 'delete') {
        setDeleting(null)
        heading.current.focus()
      }
    } else if (action === 'delete') {
      setDeleteError(persistenceMessage(result.code))
    } else {
      setFeedback({ ok: false, text: persistenceMessage(result.code) })
    }
    pending.current = false
    setBusy(false)
  }

  return (
    <div className="plan-layout">
      <header className="plan-header">
        <div><h1 ref={heading} tabIndex={-1} className="gq-title">Plans</h1>
          <p className="gq-secondary">Build routines for the way you train.</p></div>
        <div className="plan-actions">
          <Link to="/exercises" className="gq-button" data-variant="secondary">Exercise Library</Link>
          {view.state.routines.length > 0 && <Link className="gq-button" data-variant="primary" to="/create-workout">
          <Icon as={Plus} /> New routine
          </Link>}
        </div>
      </header>
      {view.state.activeSession && <div className="plan-card workout-start">
        <div><p className="gq-meta">Workout in progress</p><p className="gq-label">{view.state.activeSession.routineName}</p></div>
        <Link to="/workout-log" className="gq-button" data-variant="primary">Resume workout</Link>
      </div>}
      {feedback && <Feedback tone={feedback.ok ? 'success' : 'error'}>{feedback.text}</Feedback>}
      {view.state.routines.length ? (
        <ul className="plan-grid">
          {view.state.routines.map(routine => {
            const prescribed = routine.entries.filter(entry => entry.prescription?.setCount !== undefined)
            return (
              <li className="plan-card" key={routine.id}>
                <p className="gq-meta">{routine.entries.length} {routine.entries.length === 1 ? 'exercise' : 'exercises'}
                  {prescribed.length > 0 && ` · Sets planned for ${prescribed.length} of ${routine.entries.length}`}</p>
                <h2 className="gq-heading">{routine.name}</h2>
                <ul className="plan-preview">
                  {routine.entries.slice(0, 3).map(entry => <li key={entry.id}>{entry.exercise.name}
                    {entry.prescription?.setCount !== undefined && <span className="gq-meta"> · {entry.prescription.setCount} sets</span>}
                  </li>)}
                  {routine.entries.length > 3 && <li className="gq-meta">+{routine.entries.length - 3} more</li>}
                  {!routine.entries.length && <li>Add exercises before logging this routine.</li>}
                </ul>
                <div className="plan-actions">
                  {routine.entries.length > 0 && <Link to={`/workout-log?routine=${encodeURIComponent(routine.id)}`}
                    aria-label={`Open workout log for ${routine.name}`} className="gq-button" data-variant="primary"><Icon as={Play} /> Open workout log</Link>}
                  <Link to={`/plans/${encodeURIComponent(routine.id)}/edit`} aria-label={`Edit ${routine.name}`}
                    className="gq-button" data-variant="secondary">Edit</Link>
                  <Button variant="ghost" label={`Duplicate ${routine.name}`} disabled={busy}
                    onClick={() => change('duplicate', routine)}>Duplicate</Button>
                  <Button variant="ghost" label={`Delete ${routine.name}`} disabled={busy} aria-haspopup="dialog"
                    onClick={() => { setDeleteError(''); setDeleting(routine) }}>Delete</Button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : <section className="plan-card plan-empty">
        <Icon as={ClipboardList} />
        <h2 className="gq-heading">No routines yet</h2>
        <p className="gq-secondary">Choose exercises and save a routine to use in your next workout.</p>
        <Link to="/create-workout" className="gq-button" data-variant="primary"><Icon as={Plus} /> Create routine</Link>
      </section>}
      {deleting && <Dialog title={`Delete ${deleting.name}?`} onClose={() => { if (!pending.current) setDeleting(null) }}>
        <div className="plan-layout">
          <p className="gq-secondary">This removes the routine from Plans. Completed workouts and personal records stay available.</p>
          {deleteError && <Feedback tone="error">{deleteError}</Feedback>}
          <div className="plan-actions">
            <Button variant="secondary" disabled={busy} onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="destructive" busy={busy} onClick={() => change('delete', deleting)}>Delete routine</Button>
          </div>
        </div>
      </Dialog>}
    </div>
  )
}
