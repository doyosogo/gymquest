import { useEffect, useId, useRef } from 'react'
import { exerciseDetailText as detailText } from '../utils/recoveryPrivacy.js'

function ExerciseModal({ exercise, onClose }) {
  const dialog = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  const fields = [
    ['Primary muscle', exercise.target],
    ['Body part', exercise.bodyPart],
    ['Equipment', exercise.equipment],
    ['Movement', exercise.movement],
    ['Secondary muscles', Array.isArray(exercise.secondaryMuscles)
      ? exercise.secondaryMuscles.map(detailText).filter(Boolean).join(', ') : ''],
  ].map(([label, value]) => [label, detailText(value)]).filter(([, value]) => value)
  const instructions = Array.isArray(exercise.instructions)
    ? exercise.instructions.map(detailText).filter(Boolean) : []

  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose() }}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white backdrop:bg-black/70">
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 id={titleId} className="text-2xl font-bold">{detailText(exercise.name) || 'Exercise details'}</h2>
        <button type="button" onClick={onClose} className="rounded bg-slate-800 px-3 py-1 text-sm">
          Close
        </button>
      </div>
      <dl className="grid gap-3 text-sm">
        {fields.map(([label, value]) => (
          <div key={label}><dt className="inline font-semibold">{label}: </dt><dd className="inline capitalize">{value}</dd></div>
        ))}
      </dl>
      <section className="mt-5">
        <h3 className="mb-2 text-lg font-bold">Instructions</h3>
        {instructions.length ? (
          <ol className="list-decimal space-y-2 pl-5 text-slate-300">
            {instructions.map((step, index) => <li key={index}>{step}</li>)}
          </ol>
        ) : <p className="text-slate-300">No instructions are saved for this exercise.</p>}
      </section>
    </dialog>
  )
}

export default ExerciseModal
