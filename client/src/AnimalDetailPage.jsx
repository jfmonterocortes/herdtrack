import AddAnimalForm from './AddAnimalForm'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from './auth'
import { animalsApi } from './animalsApi'
import WeightsSection from './WeightsSection'
import HealthSection from './HealthSection'
import { formatDate } from './weightsApi'
import './herd.css'

const STATUS_LABELS = { ACTIVE: 'Active', SOLD: 'Sold', DECEASED: 'Deceased' }

export default function AnimalDetailPage() {
  const { animalId } = useParams()
  const navigate = useNavigate()
  const { request } = useAuth()
  const api = useMemo(() => animalsApi(request), [request])

  const [animal, setAnimal] = useState(null)
  const [error, setError] = useState('')
  const [showEdit, setShowEdit] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    setAnimal(null)
    setError('')
    setShowEdit(false)
    setDeleteError('')
    api
      .get(animalId)
      .then((data) => active && setAnimal(data))
      .catch((err) => active && setError(err.message))
    return () => {
      active = false
    }
  }, [api, animalId])

  async function remove() {
    if (deleting) return
    if (!window.confirm('Permanently delete ' + animal.name + '? This also removes all of this animal’s weight and health history.')) return
    setDeleting(true)
    setDeleteError('')
    try {
      await api.remove(animal.id)
      navigate('/herd', { replace: true })
    } catch (err) {
      setDeleteError(err.message)
      setDeleting(false)
    }
  }

  if (error) {
    return (
      <>
        <Link className="back-link" to="/herd">Back to herd</Link>
        <p className="herd-alert" role="alert">{error}</p>
      </>
    )
  }

  if (!animal) {
    return (
      <>
        <Link className="back-link" to="/herd">Back to herd</Link>
        <p className="card card-body empty-state">Loading animal…</p>
      </>
    )
  }

  return (
    <>
      {showEdit && (
        <AddAnimalForm
          key={animal.id}
          api={api}
          animal={animal}
          onClose={() => setShowEdit(false)}
          onUpdated={(updated) => {
            setAnimal((current) => ({ ...current, ...updated }))
            setShowEdit(false)
          }}
        />
      )}

      <Link className="back-link" to="/herd">Back to herd</Link>
      <div className="herd-header">
        <div>
          <h1>{animal.name}</h1>
          <p className="intro">
            Tag <span className="herd-tag">{animal.tagNumber}</span> · {animal.species}
            {animal.breed ? ' · ' + animal.breed : ''} · {animal.sex === 'FEMALE' ? 'Female' : 'Male'}
            {animal.birthDate ? ' · Born ' + formatDate(animal.birthDate) : ''}
          </p>
        </div>
        <span className={'herd-badge herd-badge-' + animal.status.toLowerCase()}>
          {STATUS_LABELS[animal.status]}
        </span>
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3">
        <button className="btn herd-secondary" type="button" disabled={deleting} onClick={() => setShowEdit(true)}>
          Edit animal
        </button>
        <button className="btn btn-outline-danger" type="button" disabled={deleting} onClick={remove}>
          {deleting ? 'Deleting…' : 'Delete animal'}
        </button>
      </div>
      {deleteError && <p className="herd-alert" role="alert">{deleteError}</p>}

      <WeightsSection animalId={animal.id} animalName={animal.name} />
      <HealthSection animalId={animal.id} animalName={animal.name} />
    </>
  )
}
