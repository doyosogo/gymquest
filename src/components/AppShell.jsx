import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Database } from 'lucide-react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import { usePersistence } from '../persistence/appContext.js'
import { levelProgress } from '../utils/questUtils.js'
import Brand from './Brand.jsx'
import Navbar, { WorkoutNavigation } from './Navbar.jsx'
import BackupExport from './BackupExport.jsx'
import PageContainer from './PageContainer.jsx'
import Button from './ui/Button.jsx'
import Dialog from './ui/Dialog.jsx'
import Progress from './ui/Progress.jsx'

function SidebarProgress({ xp }) {
  const level = levelProgress(xp)
  return (
    <section className="gq-sidebar-progress" aria-label="Level progression">
      <p className="gq-label">Level {level.level}</p>
      <p className="gq-meta gq-numeric">{level.current} / {level.target} XP</p>
      <Progress value={level.current} max={level.target} label="Progress to next level" />
    </section>
  )
}

export default function AppShell({ children }) {
  const { view } = usePersistence()
  const { key, pathname } = useLocation()
  const navigationType = useNavigationType()
  const main = useRef(null)
  const previousLocation = useRef(null)
  const positions = useRef(new Map())
  const [dataOpen, setDataOpen] = useState(false)
  const ready = view.phase === 'ready'
  const focused = ready && pathname === '/workout-log' && Boolean(view.state.activeSession)
  const workouts = pathname === '/workout-log' || pathname === '/history' || pathname.startsWith('/history/')
  const width = !ready ? 'reading' :
    ['/', '/dashboard', '/plans', '/create-workout', '/exercises', '/workout-log'].includes(pathname) || pathname.startsWith('/plans/') ? 'wide' : 'standard'

  useEffect(() => {
    const original = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    function closeDataOnHistoryTraversal() { setDataOpen(false) }
    window.addEventListener('popstate', closeDataOnHistoryTraversal)
    return () => {
      window.history.scrollRestoration = original
      window.removeEventListener('popstate', closeDataOnHistoryTraversal)
    }
  }, [])

  useLayoutEffect(() => {
    const previous = previousLocation.current
    const filtering = navigationType === 'REPLACE' && pathname === '/history' && previous?.pathname === pathname
    if (!filtering) {
      if (previous && previous.key !== key) main.current.focus({ preventScroll: true })
      window.scrollTo(0, navigationType === 'POP' ? positions.current.get(key) ?? 0 : 0)
    }
    previousLocation.current = { key, pathname }
    if (filtering) positions.current.set(key, window.scrollY)
    const savedPositions = positions.current
    function remember() { savedPositions.set(key, window.scrollY) }
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [key, navigationType, pathname])

  return (
    <div className="gq-shell" data-ready={ready} data-focused-workout={focused}>
      <a className="gq-skip-link" href="#main-content" onClick={event => {
        event.preventDefault()
        main.current.focus()
        main.current.scrollIntoView({ block: 'start' })
      }}>Skip to content</a>
      <header className="gq-shell-header">
        <div className="gq-shell-brand">
          {ready ? <Link to="/" aria-label="GymQuest home"><Brand /></Link> : <Brand />}
        </div>
        {ready && (
          <>
            <Navbar />
            <SidebarProgress xp={view.state.progression.xp} />
            <Button variant="ghost" className="gq-data-trigger" icon={Database}
              aria-haspopup="dialog" onClick={() => setDataOpen(true)}>Local data</Button>
          </>
        )}
      </header>
      <main id="main-content" ref={main} tabIndex={-1} className="gq-main">
        <PageContainer width={width}>
          {ready && workouts && <WorkoutNavigation />}
          {children}
        </PageContainer>
      </main>
      {ready && dataOpen && (
        <Dialog title="Local data" onClose={() => setDataOpen(false)}>
          <BackupExport />
          <Link to="/welcome" className="gq-about-link" onClick={() => setDataOpen(false)}>About GymQuest</Link>
        </Dialog>
      )}
    </div>
  )
}
