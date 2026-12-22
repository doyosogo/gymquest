import Dialog from './ui/Dialog.jsx'
import { exerciseDetailText as detailText } from '../utils/recoveryPrivacy.js'

function ExerciseModal({ exercise, onClose }) {
  const fields = [
    ['Primary muscle', exercise.target],
    ['Body part', exercise.bodyPart],
    ['Equipment', exercise.equipment],
    ['Movement pattern', exercise.movement],
    ['Secondary muscles', Array.isArray(exercise.secondaryMuscles)
      ? exercise.secondaryMuscles.map(detailText).filter(Boolean).join(', ') : ''],
  ].map(([label, value]) => [label, detailText(value)]).filter(([, value]) => value)
  const instructions = Array.isArray(exercise.instructions)
    ? exercise.instructions.map(detailText).filter(Boolean) : []

  return (
    <Dialog title={detailText(exercise.name) || 'Exercise details'} onClose={onClose}>
      <dl className="exercise-detail-fields grid gap-3 text-sm">
        {fields.map(([label, value]) => (
          <div key={label}><dt className="inline font-semibold">{label}: </dt><dd className="inline capitalize">{value}</dd></div>
        ))}
      </dl>
      <section className="exercise-detail-instructions mt-5">
        <h3 className="mb-2 text-lg font-bold">Instructions</h3>
        {instructions.length ? (
          <ol className="list-decimal space-y-2 pl-5 gq-secondary">
            {instructions.map((step, index) => <li key={index}>{step}</li>)}
          </ol>
        ) : <p className="gq-secondary">No instructions are saved for this exercise.</p>}
      </section>
    </Dialog>
  )
}

export default ExerciseModal
