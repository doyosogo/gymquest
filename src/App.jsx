import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'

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

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_#1e3a8a_0,_#020617_35%,_#020617_100%)] text-white">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8">
        <PersistenceStatus>
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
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