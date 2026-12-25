import { ChartNoAxesColumnIncreasing, ClipboardList, Dumbbell, House, Trophy } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import Icon from './ui/Icon.jsx'

const destinations = [
  { label: 'Dashboard', compactLabel: 'Home', path: '/', related: ['/dashboard'], icon: House },
  { label: 'Workouts', path: '/workout-log', related: ['/history'], icon: Dumbbell },
  { label: 'Plans', path: '/plans', related: ['/create-workout', '/exercises'], icon: ClipboardList },
  { label: 'Progress', path: '/records', icon: ChartNoAxesColumnIncreasing },
  { label: 'Quests', path: '/achievements', icon: Trophy },
]

export default function Navbar() {
  const { pathname } = useLocation()

  return (
    <nav aria-label="Main navigation" className="gq-primary-nav">
      {destinations.map(({ label, compactLabel, path, related, icon }) => {
        const history = path === '/workout-log' && (pathname === '/history' || pathname.startsWith('/history/'))
        const current = history || path === pathname || related?.includes(pathname) || (path === '/plans' && pathname.startsWith('/plans/'))
        const currentValue = history ? 'location' : current ? 'page' : undefined
        return (
          <Link key={path} to={path} aria-current={currentValue} className="gq-destination">
            <Icon as={icon} />
            {compactLabel ? (
              <>
                <span className="hidden wide:inline">{label}</span>
                <span className="wide:hidden">{compactLabel}</span>
              </>
            ) : <span>{label}</span>}
          </Link>
        )
      })}
    </nav>
  )
}

export function WorkoutNavigation() {
  return (
    <nav aria-label="Workouts" className="gq-section-nav">
      <NavLink to="/workout-log" end>Workout log</NavLink>
      <NavLink to="/history">History</NavLink>
    </nav>
  )
}
