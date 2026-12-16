import { useId } from 'react'

export default function Field({ label, hint, error, id, className = '', ...input }) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  return (
    <div className={`gq-field ${className}`}>
      <label className="gq-label" htmlFor={inputId}>{label}</label>
      <input {...input} id={inputId} className="gq-input" aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined} />
      {hint && <p id={hintId} className="gq-meta">{hint}</p>}
      {error && <p id={errorId} className="gq-field-error">{error}</p>}
    </div>
  )
}
