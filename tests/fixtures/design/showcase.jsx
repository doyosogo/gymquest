import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Info, Plus } from 'lucide-react'
import '../../../src/index.css'
import Brand from '../../../src/components/Brand.jsx'
import Button from '../../../src/components/ui/Button.jsx'
import Dialog from '../../../src/components/ui/Dialog.jsx'
import Feedback from '../../../src/components/ui/Feedback.jsx'
import Field from '../../../src/components/ui/Field.jsx'
import Progress from '../../../src/components/ui/Progress.jsx'
import Surface from '../../../src/components/ui/Surface.jsx'

export default function Showcase() {
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 tablet:px-8">
      <header className="flex items-center justify-between border-b border-(--border) pb-4">
        <Brand />
        <Brand compact />
      </header>
      <h1 className="gq-title">Design system</h1>
      <div className="grid items-start gap-4 tablet:grid-cols-2">
        <Surface header={<h2 className="gq-heading">Upper Body A</h2>}
          footer={<Button icon={Info} onClick={() => setDialogOpen(true)}>Exercise details</Button>}>
          <ul className="space-y-3">
            {[
              ['Barbell bench press', '3 sets × 8 reps at 60 kg'],
              ['Seated cable row', '3 sets × 10 reps at 45 kg'],
              ['Dumbbell shoulder press', '3 sets × 10 reps at 20 kg'],
            ].map(([name, prescription]) => (
              <li className="border-b border-(--border) pb-2" key={name}>
                <p className="gq-card-title">{name}</p>
                <p className="gq-meta gq-numeric">{prescription}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2">
            <p className="gq-label">Weekly training goal</p>
            <p className="gq-metric">2 / 3</p>
            <Progress value={2} max={3} label="Weekly training goal" />
            <p className="gq-label">XP progression · 65 / 100</p>
            <Progress value={65} label="XP progression" />
          </div>
        </Surface>
        <Surface header={<h2 className="gq-heading">Workout controls</h2>} tone="secondary">
          <div className="space-y-4">
            <Field label="Routine name" defaultValue="Upper Body A" />
            <div className="grid gap-3 min-[24rem]:grid-cols-2">
              <Field label="Weight (kg)" type="number" min="0" step="any" defaultValue="60" hint="Use 0 for an unloaded set." />
              <Field label="Reps" type="number" min="1" defaultValue="0" error="Enter at least one rep." />
            </div>
            <Field type="search" label="Search exercises" placeholder="Bench press" />
            <div className="flex flex-wrap gap-2">
              <Button>Log workout</Button>
              <Button variant="secondary">Save routine</Button>
              <Button variant="ghost">Cancel</Button>
              <Button variant="destructive">Delete</Button>
              <Button variant="secondary" icon={Plus} iconOnly label="Add exercise" />
              <Button disabled>Unavailable</Button>
              <Button busy busyLabel="Saving…">Save</Button>
            </div>
          </div>
        </Surface>
        <Surface header={<h2 className="gq-heading">Feedback</h2>}>
          <div className="space-y-2">
            <Feedback tone="success">Workout saved.</Feedback>
            <Feedback tone="error">Workout could not be saved.</Feedback>
            <Feedback tone="warning">Review the migration notes before continuing.</Feedback>
            <Feedback tone="loading">Checking saved workout data…</Feedback>
            <Feedback tone="empty">No exercises match this search.</Feedback>
          </div>
        </Surface>
        <Surface header={<h2 className="gq-heading">Palette</h2>}>
          <dl className="space-y-3">
            {['canvas', 'surface', 'surface-secondary', 'surface-elevated', 'accent', 'foreground', 'muted', 'border'].map(token => (
              <div className="flex items-center gap-3" key={token}>
                <dt className="h-6 w-10 rounded-sm border border-(--border-strong)" style={{ background: `var(--${token})` }} aria-hidden="true" />
                <dd className="gq-meta">{token}</dd>
              </div>
            ))}
          </dl>
        </Surface>
      </div>
      {dialogOpen && (
        <Dialog title="Barbell bench press" onClose={() => setDialogOpen(false)}>
          <p className="gq-secondary">Set your feet, lower the bar under control and press back to the start.</p>
        </Dialog>
      )}
    </main>
  )
}

createRoot(document.getElementById('preview')).render(<Showcase />)
