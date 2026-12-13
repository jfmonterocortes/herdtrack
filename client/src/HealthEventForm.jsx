// FILE        : HealthEventForm.jsx
// COURSE      : Advanced Web Frameworks
// ASSIGNMENT  : HerdTrack Group Project
// PROGRAMMER  : Halvin Alessandro Silva Mayes
// DATE        : 2026-12-12
// DESCRIPTION : Pop-up form to add or edit a health event for an animal.

import { useEffect, useState } from 'react'
import { EVENT_TYPES, today } from './healthApi'

function startValues(event, copyFrom) {
  if (event) {
    return {
      type: event.type,
      date: event.date.slice(0, 10),
      description: event.description,
      product: event.product || '',
      dose: event.dose || '',
      vet: event.vet || '',
      cost: event.cost === null ? '' : String(Number(event.cost)),
      nextDueDate: event.nextDueDate ? event.nextDueDate.slice(0, 10) : '',
    }
  }
  return {
    type: copyFrom ? copyFrom.type : '',
    date: today(),
    description: copyFrom ? copyFrom.description : '',
    product: copyFrom ? copyFrom.product || '' : '',
    dose: copyFrom ? copyFrom.dose || '' : '',
    vet: copyFrom ? copyFrom.vet || '' : '',
    cost: '',
    nextDueDate: '',
  }
}

export default function HealthEventForm({ animalName, event, copyFrom, onSave, onClose }) {
  const editing = Boolean(event)
  const [form, setForm] = useState(() => startValues(event, copyFrom))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  async function submit(e) {
    e.preventDefault()
    setError('')

    if (!form.type || !form.date || !form.description.trim()) {
      setError('Fill in the type, date and description.')
      return
    }

    if (form.date > today()) {
      setError('The date can not be in the future.')
      return
    }

    if (form.nextDueDate && form.nextDueDate <= form.date) {
      setError('The next due date has to be after the event date.')
      return
    }

    if (form.cost !== '' && (isNaN(form.cost) || Number(form.cost) < 0)) {
      setError('Cost must be a number of 0 or more.')
      return
    }

    setSaving(true)
    try {
      await onSave({
        type: form.type,
        date: form.date,
        description: form.description.trim(),
        product: form.product.trim() || null,
        dose: form.dose.trim() || null,
        vet: form.vet.trim() || null,
        cost: form.cost === '' ? null : Math.round(Number(form.cost) * 100) / 100,
        nextDueDate: form.nextDueDate || null,
      })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  let title = editing ? 'Edit health event' : copyFrom ? 'Mark as done' : 'Add health event'
  if (animalName) title += ' – ' + animalName

  return (
    <div className="herd-backdrop" onClick={onClose}>
      <form
        className="herd-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="health-form-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        noValidate
      >
        <div className="herd-modal-header">
          <h2 id="health-form-title">{title}</h2>
          <button type="button" className="herd-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {copyFrom && (
          <p className="health-form-note">
            This logs the treatment you just did and clears the old reminder. Set a next due date if it has to be
            repeated.
          </p>
        )}

        {error && (
          <p className="herd-alert" role="alert">
            {error}
          </p>
        )}

        <div className="herd-form-grid">
          <div className="field">
            <label htmlFor="health-type">Type *</label>
            <select id="health-type" name="type" value={form.type} onChange={change}>
              <option value="">Select…</option>
              {Object.entries(EVENT_TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="health-date">Date *</label>
            <input id="health-date" type="date" name="date" value={form.date} onChange={change} max={today()} />
          </div>

          <div className="field health-wide">
            <label htmlFor="health-description">Description *</label>
            <input
              id="health-description"
              name="description"
              value={form.description}
              onChange={change}
              placeholder="Yearly vaccine"
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="health-product">Product</label>
            <input id="health-product" name="product" value={form.product} onChange={change} placeholder="Bovishield" />
          </div>

          <div className="field">
            <label htmlFor="health-dose">Dose</label>
            <input id="health-dose" name="dose" value={form.dose} onChange={change} placeholder="5 ml" />
          </div>

          <div className="field">
            <label htmlFor="health-vet">Vet</label>
            <input id="health-vet" name="vet" value={form.vet} onChange={change} placeholder="Dr. Smith" />
          </div>

          <div className="field">
            <label htmlFor="health-cost">Cost ($)</label>
            <input
              id="health-cost"
              name="cost"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.cost}
              onChange={change}
              placeholder="45.00"
            />
          </div>

          <div className="field health-wide">
            <label htmlFor="health-next">Next due date</label>
            <input
              id="health-next"
              type="date"
              name="nextDueDate"
              value={form.nextDueDate}
              onChange={change}
              min={form.date || undefined}
            />
            <small>Leave it empty if it does not need to be repeated.</small>
          </div>
        </div>

        <div className="herd-modal-actions">
          <button type="button" className="btn herd-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary-button" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : copyFrom ? 'Mark as done' : 'Add event'}
          </button>
        </div>
      </form>
    </div>
  )
}
