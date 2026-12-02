import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-5xl font-bold text-slate-300">404</p>
      <p className="mt-2 text-slate-600">Esta página no existe.</p>
      <Link to="/" className="btn-secondary mt-6">
        Volver al inicio
      </Link>
    </div>
  )
}
