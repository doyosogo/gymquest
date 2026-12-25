export const REST_PRESETS = [30, 60, 90, 120, 180]
export const MAX_REST_SECONDS = 3600
export const DEFAULT_REST = Object.freeze({ durationSeconds: 90, autoStart: true, countdown: null })

const validMs = value => Number.isSafeInteger(value) && value >= 0
const maxMs = MAX_REST_SECONDS * 1000

export function restTimerIsValid(value) {
  if (!value || !Number.isInteger(value.durationSeconds) || value.durationSeconds < 1 ||
      value.durationSeconds > MAX_REST_SECONDS || typeof value.autoStart !== 'boolean') return false
  const timer = value.countdown
  if (timer === null) return true
  if (!timer || !validMs(timer.spanMs) || timer.spanMs > maxMs) return false
  if (timer.status === 'paused') return timer.endsAt === undefined && timer.spanMs > 0
  return timer.status === 'running' && validMs(timer.endsAt) && timer.endsAt >= timer.spanMs
}

export function readRest(rest, now) {
  const timer = rest.countdown
  if (!timer) return { status: 'idle', remainingMs: 0 }
  if (timer.status === 'paused') return { status: 'paused', remainingMs: timer.spanMs }
  const remainingMs = Math.max(0, Math.min(timer.spanMs, timer.endsAt - now))
  return { status: remainingMs > 0 ? 'running' : 'complete', remainingMs }
}

export function startRest(rest, now) {
  const spanMs = rest.durationSeconds * 1000
  return { ...rest, countdown: { status: 'running', spanMs, endsAt: now + spanMs } }
}

export function changeRest(rest, input, now) {
  const { status, remainingMs } = readRest(rest, now)
  switch (input.command) {
    case 'settings': {
      const next = { ...rest, durationSeconds: input.durationSeconds, autoStart: input.autoStart }
      return restTimerIsValid(next) ? next : null
    }
    case 'start':
      return startRest(rest, now)
    case 'pause':
      return status === 'running' ? { ...rest, countdown: { status: 'paused', spanMs: remainingMs } } : null
    case 'resume':
      return status === 'paused'
        ? { ...rest, countdown: { status: 'running', spanMs: remainingMs, endsAt: now + remainingMs } } : null
    case 'adjust': {
      if ((status !== 'running' && status !== 'paused') || ![-15, 15].includes(input.seconds)) return null
      const spanMs = Math.min(maxMs, Math.max(0, remainingMs + input.seconds * 1000))
      return { ...rest, countdown: status === 'paused' && spanMs
        ? { status: 'paused', spanMs }
        : { status: 'running', spanMs, endsAt: now + spanMs } }
    }
    case 'reset':
      return { ...rest, countdown: { status: 'paused', spanMs: rest.durationSeconds * 1000 } }
    case 'skip':
      return { ...rest, countdown: null }
    default:
      return null
  }
}
