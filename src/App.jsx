import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

import Navbar from './components/Navbar'
import PersistenceStatus from './components/PersistenceStatus.jsx'

import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import CreateWorkout from './pages/CreateWorkout'
import WorkoutLog from './pages/WorkoutLog'
import Achievements from './pages/Achievements'
import PersonalRecords from './pages/PersonalRecords'
import History from './pages/History'

function App() {
  const location = useLocation()
  const reduceMotion = useReducedMotion()

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8">
        <PersistenceStatus>
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: reduceMotion ? 0 : 0.18 }}
            >
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/create-workout" element={<CreateWorkout />} />
                <Route path="/workout-log" element={<WorkoutLog />} />
                <Route path="/records" element={<PersonalRecords />} />
                <Route path="/achievements" element={<Achievements />} />
                <Route path="/history" element={<History />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </PersistenceStatus>
      </main>
    </div>
  )
}

export default App
