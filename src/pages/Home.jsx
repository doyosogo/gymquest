import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <article className="plan-layout">
      <header>
        <p className="gq-meta">About GymQuest</p>
        <h1 className="gq-title">Plan your training. Track your progress.</h1>
        <p className="gq-secondary">Build routines, record workouts and review your progress on this device.</p>
      </header>
      <div className="plan-actions">
        <Link className="gq-button" data-variant="primary" to="/plans">Browse Plans</Link>
        <Link className="gq-button" data-variant="secondary" to="/dashboard">View Dashboard</Link>
      </div>
      <section className="plan-card">
        <h2 className="gq-heading">Your data stays in this browser</h2>
        <p className="gq-secondary">Use Local data to export a copy of your training. Clearing site data removes local history.</p>
      </section>
    </article>
  )
}
