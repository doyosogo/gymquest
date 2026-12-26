import { useEffect, useRef, useState } from 'react'
import { Target } from 'lucide-react'
import Button from './ui/Button.jsx'
import Feedback from './ui/Feedback.jsx'
import Icon from './ui/Icon.jsx'
import Progress from './ui/Progress.jsx'
import { usePersistence, persistenceMessage } from '../persistence/appContext.js'
import { useTrainingClock } from '../utils/useTrainingClock.js'
import { getWeeklyQuestProgress } from '../utils/questUtils.js'

const format = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`

function formatPeriod(start, end) {
  const lastDay = new Date(end)
  lastDay.setDate(lastDay.getDate() - 1)
  return format.formatRange(start, lastDay)
}

export default function WeeklyTrainingGoal({ className }) {
  const { view, store } = usePersistence()
  const now = useTrainingClock()
  const goal = getWeeklyQuestProgress(view.state, now)
  const pending = useRef(false)
  const [claiming, setClaiming] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const heading = useRef(null)
  useEffect(() => {
    if ((feedback?.ok || feedback?.code === 'already-claimed') && feedback.periodId === goal.periodId) heading.current.focus({ preventScroll: true })
  }, [feedback, goal.periodId])

  async function claimReward() {
    if (pending.current) return
    pending.current = true
    setClaiming(true)
    const result = await store.claimWeekly(view.revision, goal.periodId)
    setFeedback(result.ok
      ? { ok: true, periodId: goal.periodId, text: `Weekly quest reward claimed! +${result.claim.xpAwarded} XP` }
      : { ok: false, code: result.code, periodId: goal.periodId, text: persistenceMessage(result.code) })
    pending.current = false
    setClaiming(false)
  }

  const claimedElsewhere = goal.claimed && feedback?.periodId === goal.periodId && feedback.code === 'already-claimed'
  const remaining = Math.max(0, goal.target - goal.current)
  return (
    <section className={`dash-goal ${className}`} aria-labelledby="weekly-heading">
      <div className="dash-heading">
        <h2 id="weekly-heading" tabIndex={-1} ref={heading}><Icon as={Target} /> Weekly goal</h2>
        <strong className="gq-numeric">{goal.current} / {goal.target}</strong>
      </div>
      <p className="gq-meta">{formatPeriod(goal.start, goal.end)}</p>
      <Progress value={goal.current} max={goal.target} label="Weekly training goal" />
      <div className="dash-goal-footer">
        <p className="gq-meta" role="status">{goal.claimed ? (claimedElsewhere ? 'Reward already claimed in another tab' : 'Reward claimed') : goal.completed
          ? `Goal reached · +${goal.rewardXP} XP available`
          : `${plural(remaining, 'workout')} to go · +${goal.rewardXP} XP reward`}</p>
        {goal.completed && !goal.claimed && (
          <Button variant="secondary" busy={claiming} busyLabel="Saving…" onClick={claimReward}>Claim Reward</Button>
        )}
      </div>
      {feedback && feedback.periodId === goal.periodId && (feedback.ok || !goal.claimed) && <Feedback tone={feedback.ok ? 'success' : 'error'}>{feedback.text}</Feedback>}
    </section>
  )
}
