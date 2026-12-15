// FILE        : HealthSection.jsx
// COURSE      : Advanced Web Frameworks
// ASSIGNMENT  : HerdTrack Group Project
// PROGRAMMER  : Halvin Alessandro Silva Mayes
// DATE        : 2026-12-12
// DESCRIPTION : Health history of one animal, shown on the animal detail page.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from './auth'
import HealthEventForm from './HealthEventForm'
import { EVENT_TYPES, daysFromToday, dueLabel, formatCost, healthApi } from './healthApi'
import { formatDate } from './weightsApi'
import './weights.css'
import './health.css'

export default function HealthSection({ animalId, animalName }) {
  const { request } = useAuth()
  const api = useMemo(() => healthApi(request), [request])

  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formEvent, setFormEvent] = useState(null)
  const [showForm, setShowForm] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      setEvents(await api.list(animalId))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [api, animalId])

  useEffect(() => {
    load()
  }, [load])

  function openNew() {
    setFormEvent(null)
    setShowForm(true)
  }

  function openEdit(event) {
    setFormEvent(event)
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setFormEvent(null)
  }

  async function save(data) {
    if (formEvent) {
      await api.update(formEvent.id, data)
    } else {
      await api.create(animalId, data)
    }
    closeForm()
    await load()
  }

  async function remove(event) {
    if (!window.confirm('Delete "' + event.description + '" from ' + formatDate(event.date) + '?')) return
    try {
      await api.remove(event.id)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const nextDue = events
    .filter((e) => e.nextDueDate)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0]

  return (
    <section className="health-section" aria-labelledby="health-title">
      <div className="herd-header">
        <h2 id="health-title">Health history</h2>
        <button className="btn primary-button" type="button" onClick={openNew}>
          + Add health event
        </button>
      </div>

      {error && (
        <p className="herd-alert" role="alert">
          {error}
        </p>
      )}

      {nextDue && (
        <div className={'health-next ' + (daysFromToday(nextDue.nextDueDate) < 0 ? 'health-next-overdue' : '')}>
          <span>Next due</span>
          <strong>
            {nextDue.description} · {formatDate(nextDue.nextDueDate)}
          </strong>
          <em>{dueLabel(nextDue.nextDueDate)}</em>
        </div>
      )}

      {loading ? (
        <p className="card card-body empty-state">Loading health events…</p>
      ) : events.length === 0 ? (
        <div className="card card-body empty-state herd-empty">
          <p>No health events yet.</p>
          <button className="btn primary-button" type="button" onClick={openNew}>
            Add the first health event
          </button>
        </div>
      ) : (
        <div className="herd-table-wrap">
          <table className="herd-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Description</th>
                <th>Vet</th>
                <th>Cost</th>
                <th>Next due</th>
                <th aria-label="Actions"></th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td className="health-nowrap">{formatDate(e.date)}</td>
                  <td>
                    <span className={'health-type health-type-' + e.type.toLowerCase()}>{EVENT_TYPES[e.type]}</span>
                  </td>
                  <td>
                    <div className="health-description">{e.description}</div>
                    {(e.product || e.dose) && (
                      <div className="health-detail">{[e.product, e.dose].filter(Boolean).join(' · ')}</div>
                    )}
                  </td>
                  <td>{e.vet || '—'}</td>
                  <td className="health-nowrap">{formatCost(e.cost)}</td>
                  <td className="health-nowrap">
                    {e.nextDueDate ? (
                      <>
                        {formatDate(e.nextDueDate)}
                        <div className={'health-detail ' + (daysFromToday(e.nextDueDate) < 0 ? 'health-late' : '')}>
                          {dueLabel(e.nextDueDate)}
                        </div>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="weights-actions">
                    <button className="btn btn-link text-button" type="button" onClick={() => openEdit(e)}>
                      Edit
                    </button>
                    <button className="btn btn-link weights-delete" type="button" onClick={() => remove(e)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && <HealthEventForm animalName={animalName} event={formEvent} onSave={save} onClose={closeForm} />}
    </section>
  )
}
