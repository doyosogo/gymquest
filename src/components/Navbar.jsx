import { NavLink } from 'react-router-dom'

function Navbar() {
  const base = 'px-3 py-1 rounded transition text-sm'

  const active = 'bg-blue-600 text-white'

  const inactive = 'text-slate-400 hover:text-white hover:bg-slate-800'

  return (
    <nav className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <NavLink to="/" className="text-2xl font-bold">
          GymQuest
        </NavLink>

        <div className="flex gap-2">
          <NavLink
            to="/"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            Home
          </NavLink>

          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            Dashboard
          </NavLink>

          <NavLink
            to="/create-workout"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            Create
          </NavLink>

          <NavLink
            to="/workout-log"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            Log
          </NavLink>

          <NavLink
            to="/records"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            Records
          </NavLink>

          <NavLink
            to="/achievements"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            Achievements
          </NavLink>

          <NavLink
            to="/history"
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            History
          </NavLink>
        </div>
      </div>
    </nav>
  )
}

export default Navbar