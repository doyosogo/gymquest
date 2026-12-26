import { useEffect, useState } from 'react'

// Keep an open view current at day boundaries and after foregrounding.
export function useTrainingClock() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const refresh = () => setTick(tick => tick + 1)
    const interval = setInterval(refresh, 30000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return new Date()
}
