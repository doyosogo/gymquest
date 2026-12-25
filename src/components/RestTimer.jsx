import { useEffect, useState } from 'react'
import { Clock3, Settings2 } from 'lucide-react'
import Button from './ui/Button.jsx'
import Dialog from './ui/Dialog.jsx'
import Field from './ui/Field.jsx'
import Icon from './ui/Icon.jsx'
import { DEFAULT_REST, MAX_REST_SECONDS, REST_PRESETS, readRest } from '../persistence/restTimer.js'

const statusLabels = { idle: 'Ready', running: 'Resting', paused: 'Paused', complete: 'Rest complete' }

export default function RestTimer({ session, saving, run, open }) {
  const rest = session.rest ?? DEFAULT_REST
  const [now, setNow] = useState(Date.now)
  const endsAt = rest.countdown?.endsAt

  useEffect(() => {
    if (endsAt === undefined) return
    let tick
    function refresh() {
      clearTimeout(tick)
      const current = Date.now()
      setNow(current)
      if (current < endsAt) tick = setTimeout(refresh, Math.min(250, endsAt - current))
    }
    tick = setTimeout(refresh, 0)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(tick)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [endsAt])

  const { status, remainingMs } = readRest(rest, now)
  const seconds = Math.ceil(remainingMs / 1000)
  const displayed = status === 'idle' ? rest.durationSeconds : seconds
  const time = `${Math.floor(displayed / 60)}:${String(displayed % 60).padStart(2, '0')}`
  const controls = status === 'running' || status === 'paused'
  const command = (name, extra) => run({ action: 'rest', command: name, base: rest, ...extra })

  return <section className="plan-card workout-rest" aria-labelledby="rest-heading" data-rest-status={status}>
    <div className="workout-rest-header">
      <div>
        <h2 id="rest-heading" className="gq-heading"><Icon as={Clock3} /> Rest timer</h2>
        <p role="status" className="gq-meta">{statusLabels[status]}</p>
      </div>
      <output className="workout-clock" role="timer" aria-live="off" aria-label="Rest time">{time}</output>
      <Button variant="ghost" icon={Settings2} iconOnly label="Rest settings" disabled={saving}
        onClick={() => open({ kind: 'rest', base: rest })} />
    </div>
    <div className="plan-actions workout-rest-actions">
      {controls ? <>
        <Button variant="secondary" disabled={saving} onClick={() => command(status === 'running' ? 'pause' : 'resume')}>
          {status === 'running' ? 'Pause rest' : 'Resume rest'}
        </Button>
        <Button variant="ghost" disabled={saving} label="Subtract 15 seconds" onClick={() => command('adjust', { seconds: -15 })}>−15 s</Button>
        <Button variant="ghost" disabled={saving} label="Add 15 seconds" onClick={() => command('adjust', { seconds: 15 })}>+15 s</Button>
      </> : <Button variant="secondary" disabled={saving} onClick={() => command('start')}>Start rest</Button>}
      {status !== 'idle' && <>
        <Button variant="ghost" disabled={saving} onClick={() => command('reset')}>Reset rest</Button>
        <Button variant="ghost" disabled={saving} onClick={() => command('skip')}>Skip rest</Button>
      </>}
    </div>
  </section>
}

export function RestSettings({ base, busy, onClose, onSave, children }) {
  const [duration, setDuration] = useState(String(base.durationSeconds))
  const [autoStart, setAutoStart] = useState(base.autoStart)

  return <Dialog title="Rest settings" onClose={onClose}>
    <form className="plan-layout" onSubmit={event => {
      event.preventDefault()
      onSave({ action: 'rest', command: 'settings', base, durationSeconds: Number(duration), autoStart })
    }}>
      <div className="plan-actions" role="group" aria-label="Rest duration presets">
        {REST_PRESETS.map(seconds => <Button key={seconds} variant="secondary" aria-pressed={duration === String(seconds)}
          disabled={busy} onClick={() => setDuration(String(seconds))}>{seconds} s</Button>)}
      </div>
      <Field label="Rest duration (seconds)" type="number" inputMode="numeric" min={1} max={MAX_REST_SECONDS}
        step={1} required value={duration} disabled={busy} onChange={event => setDuration(event.target.value)} />
      <label className="workout-auto-rest"><input type="checkbox" checked={autoStart} disabled={busy}
        onChange={event => setAutoStart(event.target.checked)} /> Start rest automatically after logging a new set</label>
      <p className="gq-meta">Applies to this workout. A countdown already underway keeps its remaining time.</p>
      {children}
      <div><Button type="submit" busy={busy}>Save rest settings</Button></div>
    </form>
  </Dialog>
}
