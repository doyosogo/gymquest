import { useState } from 'react'
import { Link } from 'react-router-dom'
import ExerciseDiscovery from '../components/ExerciseDiscovery.jsx'
import ExerciseModal from '../components/ExerciseModal.jsx'

export default function ExerciseLibrary() {
  const [selected, setSelected] = useState(null)

  return (
    <div className="plan-layout exercise-library">
      <header className="plan-header">
        <div>
          <h1 className="gq-title">Exercise Library</h1>
          <p className="gq-secondary">Find exercises for your next routine.</p>
        </div>
        <Link to="/plans" className="gq-button" data-variant="secondary">Back to Plans</Link>
      </header>
      <ExerciseDiscovery onDetails={setSelected} />
      {selected && <ExerciseModal exercise={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}
