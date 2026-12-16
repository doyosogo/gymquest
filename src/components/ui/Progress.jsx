export default function Progress({ value, max = 100, label }) {
  const validMax = Number.isFinite(max) && max > 0
  const validValue = validMax && Number.isFinite(value)
  if (!validValue) {
    return <p className="gq-meta">{label} unavailable</p>
  }
  return <progress className="gq-progress" max={max} value={Math.min(max, Math.max(0, value))} aria-label={label} />
}
