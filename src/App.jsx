import { Routes, Route, useLocation } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import Feedback from './components/ui/Feedback.jsx'

import AppShell from './components/AppShell.jsx'
import PersistenceStatus from './components/PersistenceStatus.jsx'

import Dashboard from './pages/Dashboard.jsx'

const Home = lazy(() => import('./pages/Home.jsx'))
const ExerciseLibrary = lazy(() => import('./pages/ExerciseLibrary.jsx'))
const Plans = lazy(() => import('./pages/Plans.jsx'))
const CreateWorkout = lazy(() => import('./pages/CreateWorkout.jsx'))
const WorkoutLog = lazy(() => import('./pages/WorkoutLog.jsx'))
const Achievements = lazy(() => import('./pages/Achievements.jsx'))
const PersonalRecords = lazy(() => import('./pages/PersonalRecords.jsx'))
const History = lazy(() => import('./pages/History.jsx'))
const WorkoutReview = lazy(() => import('./pages/WorkoutReview.jsx'))

function App() {
  const location = useLocation()

  return (
    <AppShell>
      <PersistenceStatus>
        <Suspense key={location.pathname} fallback={<Feedback tone="loading">Loading this page…</Feedback>}>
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
        </Suspense>
      </PersistenceStatus>
    </AppShell>
  )
}

export default App
