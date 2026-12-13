// FILE        : HealthPage.jsx
// COURSE      : Advanced Web Frameworks
// ASSIGNMENT  : HerdTrack Group Project
// PROGRAMMER  : Halvin Alessandro Silva Mayes
// DATE        : 2026-12-12
// DESCRIPTION : Health page with the overdue and upcoming treatments of the farm.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from './auth'
import HealthEventForm from './HealthEventForm'
import { EVENT_TYPES, dueLabel, healthApi } from './healthApi'
import { formatDate } from './weightsApi'
import './herd.css'
import './weights.css'
import './health.css'

const RANGES = [7, 30, 90]

function EventTable({ events, late, onDone }) {
  return (
    <div className="herd-table-wrap">
      <table className="herd-table">
        <thead>
          <tr>
            <th>Animal</th>
            <th>Type</th>
            <th>Treatment</th>
            <th>Due</th>
            <th aria-label="Actions"></th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id}>
              <td>
                <Link className="herd-name" to={'/herd/' + e.animal.id}>
                  {e.animal.name}
                </Link>
                <div className="health-detail herd-tag">{e.animal.tagNumber}</div>
              </td>
              <td>
                <span className={'health-type health-type-' + e.type.toLowerCase()}>{EVENT_TYPES[e.type]}</span>
              </td>
              <td>
                <div className="health-description">{e.description}</div>
                {(e.product || e.dose) && (
                  <div className="health-detail">{[e.product, e.dose].filter(Boolean).join(' · ')}</div>
                )}
              </td>
              <td className="health-nowrap">
                {formatDate(e.nextDueDate)}
                <div className={'health-detail ' + (late ? 'health-late' : '')}>{dueLabel(e.nextDueDate)}</div>
              </td>
              <td className="weights-actions">
                <button className="btn herd-secondary health-done" type="button" onClick={() => onDone(e)}>
                  Mark as done
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function HealthPage() {
  const { request } = useAuth()
  const api = useMemo(() => healthApi(request), [request])

  const [days, setDays] = useState(30)
  const [overdue, setOverdue] = useState([])
  const [upcoming, setUpcoming] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [doneEvent, setDoneEvent] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const [late, soon] = await Promise.all([api.overdue(), api.upcoming(days)])
      setOverdue(late)
      setUpcoming(soon)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [api, days])

  useEffect(() => {
    load()
  }, [load])

  async function markDone(data) {
    await api.create(doneEvent.animal.id, data)
    await api.update(doneEvent.id, { nextDueDate: null })
    setDoneEvent(null)
    await load()
  }

  return (
    <>
      <div className="herd-header">
        <div>
          <h1>Health</h1>
          <p className="intro">Treatments, vaccines and vet visits that are due on your farm.</p>
        </div>
      </div>

      <div className="health-summary">
        <div className={'weights-stat ' + (overdue.length > 0 ? 'health-stat-late' : '')}>
          <span>Overdue</span>
          <strong>{loading ? '—' : overdue.length}</strong>
        </div>
        <div className="weights-stat">
          <span>Due in the next {days} days</span>
          <strong>{loading ? '—' : upcoming.length}</strong>
        </div>
      </div>

      {error && (
        <p className="herd-alert" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="card card-body empty-state">Loading treatments…</p>
      ) : (
        <>
          <section className="health-block" aria-labelledby="overdue-title">
            <h2 id="overdue-title">Overdue</h2>
            {overdue.length === 0 ? (
              <p className="card card-body empty-state">Nothing is overdue. Nice work!</p>
            ) : (
              <EventTable events={overdue} late onDone={setDoneEvent} />
            )}
          </section>

          <section className="health-block" aria-labelledby="upcoming-title">
            <div className="health-block-header">
              <h2 id="upcoming-title">Upcoming</h2>
              <select aria-label="Show the next" value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {RANGES.map((r) => (
                  <option key={r} value={r}>
                    Next {r} days
                  </option>
                ))}
              </select>
            </div>
            {upcoming.length === 0 ? (
              <p className="card card-body empty-state">Nothing is due in the next {days} days.</p>
            ) : (
              <EventTable events={upcoming} onDone={setDoneEvent} />
            )}
          </section>
        </>
      )}

      {doneEvent && (
        <HealthEventForm
          animalName={doneEvent.animal.name}
          copyFrom={doneEvent}
          onSave={markDone}
          onClose={() => setDoneEvent(null)}
        />
      )}
    </>
  )
}
