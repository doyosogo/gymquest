import { Routes, Route, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'

import AppShell from './components/AppShell.jsx'
import PersistenceStatus from './components/PersistenceStatus.jsx'

import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import ExerciseLibrary from './pages/ExerciseLibrary.jsx'
import Plans from './pages/Plans.jsx'
import CreateWorkout from './pages/CreateWorkout'
import WorkoutLog from './pages/WorkoutLog'
import Achievements from './pages/Achievements'
import PersonalRecords from './pages/PersonalRecords'
import History from './pages/History'
import WorkoutReview from './pages/WorkoutReview.jsx'

function App() {
  const location = useLocation()
  const reduceMotion = useReducedMotion()

  return (
    <AppShell>
      <PersistenceStatus>
        <motion.div
          key={location.pathname}
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.18 }}
        >
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/welcome" element={<Home />} />
            <Route path="/exercises" element={<ExerciseLibrary />} />
            <Route path="/plans" element={<Plans />} />
            <Route path="/plans/:routineId/edit" element={<CreateWorkout />} />
            <Route path="/create-workout" element={<CreateWorkout />} />
            <Route path="/workout-log" element={<WorkoutLog />} />
            <Route path="/records" element={<PersonalRecords />} />
            <Route path="/achievements" element={<Achievements />} />
            <Route path="/history" element={<History />} />
            <Route path="/history/:sessionId" element={<WorkoutReview />} />
            <Route path="/history/:sessionId/complete" element={<WorkoutReview summary />} />
          </Routes>
        </motion.div>
      </PersistenceStatus>
    </AppShell>
  )
}

export default App
