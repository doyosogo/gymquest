import { NavLink } from 'react-router-dom'
import Brand from './Brand.jsx'

const links = [
  ['/', 'Home'],
  ['/dashboard', 'Dashboard'],
  ['/create-workout', 'Create'],
  ['/workout-log', 'Log'],
  ['/records', 'Records'],
  ['/achievements', 'Achievements'],
  ['/history', 'History'],
]

export default function Navbar() {
  return (
    <nav aria-label="Main navigation" className="gq-nav">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 tablet:justify-between">
        <NavLink to="/" end className="inline-flex min-h-11 items-center"><Brand /></NavLink>
        <div className="flex flex-wrap gap-1">
          {links.map(([path, label]) => <NavLink key={path} to={path} end className="gq-nav-link">{label}</NavLink>)}
        </div>
      </div>
    </nav>
  )
}
