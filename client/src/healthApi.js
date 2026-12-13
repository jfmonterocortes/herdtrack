// FILE        : healthApi.js
// COURSE      : Advanced Web Frameworks
// ASSIGNMENT  : HerdTrack Group Project
// PROGRAMMER  : Halvin Alessandro Silva Mayes
// DATE        : 2026-12-12
// DESCRIPTION : Calls to the health event endpoints and helpers to show them.

export function healthApi(request) {
  return {
    list(animalId) {
      return request('/animals/' + animalId + '/health-events')
    },
    create(animalId, event) {
      return request('/animals/' + animalId + '/health-events', { method: 'POST', body: event })
    },
    update(eventId, changes) {
      return request('/health-events/' + eventId, { method: 'PUT', body: changes })
    },
    remove(eventId) {
      return request('/health-events/' + eventId, { method: 'DELETE' })
    },
    upcoming(days) {
      return request('/health-events/upcoming?days=' + days)
    },
    overdue() {
      return request('/health-events/overdue')
    },
  }
}

export const EVENT_TYPES = {
  VET_VISIT: 'Vet visit',
  TREATMENT: 'Treatment',
  VACCINE: 'Vaccine',
  OTHER: 'Other',
}

export function today() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 10)
}

export function daysFromToday(date) {
  const day = 24 * 60 * 60 * 1000
  return Math.round((Date.parse(date.slice(0, 10)) - Date.parse(today())) / day)
}

export function dueLabel(date) {
  const days = daysFromToday(date)
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  if (days > 1) return 'In ' + days + ' days'
  if (days === -1) return '1 day overdue'
  return -days + ' days overdue'
}

export function formatCost(cost) {
  if (cost === null || cost === undefined) return '—'
  return '$' + Number(cost).toFixed(2)
}
