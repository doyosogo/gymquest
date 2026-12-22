import { useId, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import Button from './ui/Button.jsx'
import Feedback from './ui/Feedback.jsx'
import Field from './ui/Field.jsx'
import { discoverExercises, equipmentTypes, muscleGroups } from '../data/exercises.js'

function Filter({ label, options, value, onChange }) {
  const id = useId()
  return <div className="gq-field">
    <label htmlFor={id} className="gq-label">{label}</label>
    <select id={id} className="gq-input capitalize" value={value} onChange={event => onChange(event.target.value)}>
      <option value="">All</option>
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select>
  </div>
}

export default function ExerciseDiscovery({ inputId, onDetails, onAdd, added = [], disabled = false }) {
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [equipment, setEquipment] = useState('')
  const pageSize = onAdd ? 6 : 18
  const [limit, setLimit] = useState(pageSize)
  const results = discoverExercises({ query, muscle, equipment })
  const filtered = Boolean(query.trim() || muscle || equipment)

  return <div className="exercise-discovery">
    <form className="plan-search" onSubmit={event => {
      event.preventDefault()
      setQuery(input)
      setLimit(pageSize)
    }}>
      <Field id={inputId} label="Search exercises" type="search" placeholder="Search exercise"
        value={input} onChange={event => setInput(event.target.value)} />
      <Button type="submit" variant="secondary" icon={Search}>Search</Button>
    </form>
    <div className="exercise-filters">
      <Filter label="Muscle group" options={muscleGroups} value={muscle} onChange={value => { setMuscle(value); setLimit(pageSize) }} />
      <Filter label="Equipment" options={equipmentTypes} value={equipment} onChange={value => { setEquipment(value); setLimit(pageSize) }} />
    </div>
    <div className="exercise-result-bar">
      <p className="gq-meta" role="status">{results.length} {results.length === 1 ? 'exercise' : 'exercises'}
        {results.length > limit && ` · Showing ${limit}`}</p>
      {(filtered || input) && <Button variant="ghost" onClick={() => {
        setInput('')
        setQuery('')
        setMuscle('')
        setEquipment('')
        setLimit(pageSize)
      }}>Clear filters</Button>}
    </div>
    {!results.length && <Feedback tone="empty">No exercises match. Try another search or clear the filters.</Feedback>}
    <ul className="exercise-results" aria-label="Exercise results">
      {results.slice(0, limit).map(exercise => {
        const count = onAdd ? added.filter(id => id === exercise.id).length : 0
        return <li key={exercise.id} className="exercise-result">
          <div>
            <h3 className="gq-card-title">{exercise.name}</h3>
            <p className="gq-meta capitalize">{exercise.target} · {exercise.equipment}</p>
            <p className="gq-meta">{exercise.movement}{count > 0 && ` · Added ${count}`}</p>
          </div>
          <div className="plan-actions">
            <Button variant="ghost" aria-haspopup="dialog" label={`More Info: ${exercise.name}`}
              onClick={() => onDetails(exercise)}>More Info</Button>
            {onAdd && <Button variant="secondary" icon={Plus} label={`Add ${exercise.name}`} disabled={disabled}
              onClick={() => onAdd(exercise)}>Add</Button>}
          </div>
        </li>
      })}
    </ul>
    {results.length > limit && <div><Button variant="secondary" onClick={() => setLimit(value => value + pageSize)}>
      Show more exercises
    </Button></div>}
  </div>
}
