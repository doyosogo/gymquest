import { useRef, useState } from 'react'
import { persistenceMessage, usePersistence } from '../persistence/appContext.js'

const button = 'rounded bg-blue-600 px-4 py-2 font-medium disabled:opacity-50'

function ExportButton() {
  const { store } = usePersistence()
  const [message, setMessage] = useState('')

  function download() {
    const result = store.exportBackup()
    if (!result.ok) {
      setMessage(persistenceMessage(result.code))
      return
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'gymquest-recovery.json'
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    const details = [
      result.partial && 'Some storage entries were unavailable.',
      result.redacted && 'Recognised credentials were omitted from the export.',
    ].filter(Boolean)
    setMessage(['Backup download started.', ...details].join(' '))
  }

  return (
    <div className="space-y-2">
      <button type="button" className={button} onClick={download}>Export recovery copy</button>
      <p className="text-sm text-slate-300">The file may contain private workout data. Keep it somewhere safe. A separate export survives clearing this site’s browser data.</p>
      {message && <p role="status">{message}</p>}
    </div>
  )
}

function Migration({ plan }) {
  const { view, store } = usePersistence()
  const [accepted, setAccepted] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const needsReview = plan.status === 'recoverable'
  const { imported, issues } = plan.report

  async function confirm() {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    const result = await store.confirmMigration(plan.legacySnapshot, accepted === plan)
    if (!result.ok) setMessage(persistenceMessage(result.code))
    pending.current = false
    setBusy(false)
  }

  return (
    <>
      <h1 className="text-3xl font-bold">Review your workout data</h1>
      <p>GymQuest found saved data from the previous version. Migration keeps the original data and verifies a local backup before saving the new format. Close other GymQuest tabs, especially older ones, before continuing.</p>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {[
          ['Routines', imported.routines], ['Completed workouts', imported.completedSessions],
          ['Personal records', imported.personalRecords], ['XP', plan.state.progression.xp],
          ['Streak', plan.state.progression.streak], ['Weekly claims', imported.rewardClaims],
        ].map(([label, count]) => <div key={label}><dt className="text-slate-300">{label}</dt><dd className="text-xl font-semibold">{count}</dd></div>)}
      </dl>
      {issues.length > 0 && (
        <details open={needsReview}>
          <summary>{issues.length} migration {issues.length === 1 ? 'note' : 'notes'}</summary>
          <p className="mt-2 text-slate-300">Unresolved exercise identities stay separate. Invalid values may be excluded from the active app and remain available in the recovery copy.</p>
          <ul className="mt-2 list-disc pl-5">
            {issues.map(({ path, code, severity }, index) => (
              <li key={index}>{path} · {severity === 'warning' ? 'Review' : 'Note'} · {code.replaceAll('-', ' ')}</li>
            ))}
          </ul>
        </details>
      )}
      {view.notice === 'legacy-changed' && <p role="status">Original data changed in another tab. Confirming checks the preview again.</p>}
      <ExportButton />
      {needsReview && <label className="flex items-center gap-2"><input type="checkbox" checked={accepted === plan} onChange={event => setAccepted(event.target.checked ? plan : null)} />I reviewed the issues and want to continue with the recoverable data.</label>}
      <button type="button" className={button} disabled={busy || (needsReview && accepted !== plan)} onClick={confirm}>
        {busy ? 'Verifying backup…' : 'Confirm migration'}
      </button>
      {message && <p role="alert">{message}</p>}
    </>
  )
}

export default function PersistenceStatus({ children }) {
  const { view, store } = usePersistence()
  if (view.phase === 'ready') {
    const notice = {
      'tab-updated': 'Saved data was refreshed from another tab.',
      'tab-conflict': 'Another tab changed saved data. Review it before trying again.',
      'legacy-changed': 'An older GymQuest tab changed legacy data. Close the older tab. Those changes are separate from the current data.',
    }[view.notice]
    return (
      <>
        <div className="mb-4">
          <details><summary>Local backup</summary><ExportButton /></details>
          {!view.coordinated && <p role="status" className="mt-2 text-sm text-slate-300">This browser cannot lock saves across tabs. Use one GymQuest tab when changing data.</p>}
          {notice && <p role="status" className="mt-2 text-sm text-yellow-300">{notice}</p>}
        </div>
        {children}
      </>
    )
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-6">
      {view.phase === 'loading' && <p role="status">Checking saved workout data…</p>}
      {view.phase === 'migration' && <Migration plan={view.plan} />}
      {view.phase === 'recovery' && (
        <>
          <h1 className="text-3xl font-bold">Workout data recovery</h1>
          <p role="alert">{persistenceMessage(view.code)}</p>
          <p>Your available saved data stays in this browser. Clearing site data can remove it and its local backup.</p>
          <ExportButton />
          <button type="button" className={button} onClick={() => void store.reload()}>Check storage again</button>
        </>
      )}
    </section>
  )
}
