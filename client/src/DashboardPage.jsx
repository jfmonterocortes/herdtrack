import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from './auth'
import { formatDate } from './weightsApi'

const STATUS_LABELS = { ACTIVE: 'Active', SOLD: 'Sold', DECEASED: 'Deceased' }

export default function DashboardPage() {
  const { user, request } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setDashboard(null)
    setError('')
    request('/dashboard', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setDashboard(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message)
      })
    return () => controller.abort()
  }, [request, attempt])

  return (
    <>
      <div className="herd-header dashboard-heading">
        <div>
          <h1>Dashboard</h1>
          <p className="intro">{user.farmName || 'Your farm'} · {user.email}</p>
        </div>
        <nav className="d-flex gap-2" aria-label="Farm shortcuts">
          <Link className="btn primary-button" to="/herd">View herd</Link>
          <Link className="btn herd-secondary" to="/health">View health</Link>
        </nav>
      </div>

      {error ? (
        <div className="herd-alert" role="alert">
          <p>Could not load dashboard. {error}</p>
          <button className="btn herd-secondary mt-2" type="button" onClick={() => setAttempt((value) => value + 1)}>
            Try again
          </button>
        </div>
      ) : !dashboard ? (
        <p className="card card-body empty-state" role="status">Loading dashboard…</p>
      ) : (
        <>
          <div className="row row-cols-1 row-cols-md-3 g-3 dashboard-metrics">
            <div className="col">
              <Link className="card card-body dashboard-link h-100" to="/herd">
                <h2>Total animals</h2>
                <strong className="fs-2">{dashboard.totalAnimals}</strong>
              </Link>
            </div>
            <div className="col">
              <Link className="card card-body dashboard-link h-100" to="/health">
                <h2>Upcoming health events</h2>
                <strong className="fs-2">{dashboard.upcomingHealthEvents}</strong>
                <span>Next 30 days</span>
              </Link>
            </div>
            <div className="col">
              <Link className="card card-body dashboard-link dashboard-overdue h-100" to="/health">
                <h2>Overdue health events</h2>
                <strong className="fs-2">{dashboard.overdueHealthEvents}</strong>
                <span className="dashboard-card-action">View Health</span>
              </Link>
            </div>
          </div>

          <div className="row row-cols-1 row-cols-md-2 g-3 mt-1">
            <section className="col" aria-labelledby="species-title">
              <div className="card card-body dashboard-section h-100">
                <h2 className="h5 mb-3" id="species-title">Animals by species</h2>
                {dashboard.animalsBySpecies.length === 0 ? (
                  <p>No animals added yet.</p>
                ) : (
                  <ul className="list-group list-group-flush">
                    {dashboard.animalsBySpecies.map(({ species, _count }) => (
                      <li className="list-group-item d-flex justify-content-between gap-3" key={species}>
                        <span>{species}</span><strong>{_count.id}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
            <section className="col" aria-labelledby="status-title">
              <div className="card card-body dashboard-section h-100">
                <h2 className="h5 mb-3" id="status-title">Animals by status</h2>
                <ul className="list-group list-group-flush">
                  {Object.entries(STATUS_LABELS).map(([status, label]) => (
                    <li className="list-group-item d-flex justify-content-between gap-3" key={status}>
                      <span>{label}</span>
                      <strong>{dashboard.animalsByStatus.find((group) => group.status === status)?._count.id ?? 0}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>

          <section className="card card-body dashboard-section mt-3" aria-labelledby="activity-title">
            <h2 className="h5 mb-3" id="activity-title">Recent activity</h2>
            {dashboard.recentActivity.length === 0 ? (
              <p>No activity yet.</p>
            ) : (
              <ul className="list-group list-group-flush">
                {dashboard.recentActivity.map((activity, index) => (
                  <li className="list-group-item d-flex flex-wrap justify-content-between gap-2" key={index}>
                    <span>{activity.description}</span>
                    <time dateTime={activity.date}>{formatDate(activity.date)}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  )
}
