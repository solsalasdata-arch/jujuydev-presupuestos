import { Link } from 'react-router-dom'
import { PageMetadata } from '../components/PageMetadata'

export function NotFound() {
  return (
    <div className="py-20 text-center">
      <PageMetadata title="Página no encontrada · JujuyDev" />
      <p className="text-5xl font-bold text-slate-600" aria-hidden="true">404</p>
      <h1 className="mt-2 text-slate-600">Esta página no existe.</h1>
      <Link to="/" className="btn-secondary mt-6">
        Volver al inicio
      </Link>
    </div>
  )
}
