import { FlaskConical, LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

export function Layout() {
  const { session, signOut } = useAuth()
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive ? 'bg-white/15 text-white' : 'text-slate-300 hover:text-white'
    }`

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">
        Saltar al contenido
      </a>
      <header className="sticky top-0 z-40 bg-slate-900 print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-8 w-8" />
            <span className="leading-tight">
              <span className="block text-sm font-bold text-white">JujuyDev</span>
              <span className="block text-[11px] font-medium tracking-wide text-slate-400 uppercase">Presupuestos abiertos</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1" aria-label="Navegación principal">
            <NavLink to="/" end className={navClass} aria-label="Eventos">
              <LayoutDashboard size={16} /> <span className="hidden sm:inline">Eventos</span>
            </NavLink>
            <NavLink to="/organizador" className={navClass} aria-label="Organizador">
              <ShieldCheck size={16} /> <span className="hidden sm:inline">Organizador</span>
            </NavLink>
            {session && (
              <button type="button" onClick={() => void signOut()} className={navClass({ isActive: false })} aria-label="Cerrar sesión">
                <LogOut size={16} />
              </button>
            )}
          </nav>
        </div>
        <div className="bg-sol-gradient h-1" />
      </header>
      {api.mode === 'demo' && (
        <div className="border-b border-amber-200 bg-amber-50 print:hidden">
          <p className="mx-auto max-w-6xl px-4 py-2 text-xs text-amber-800">
            <FlaskConical size={14} className="mr-1.5 inline align-[-2px]" />
            Modo demo: los datos se guardan solo en este navegador. Configurá <code>VITE_SUPABASE_URL</code> y{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> para usar Supabase.
          </p>
        </div>
      )}
      <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 scroll-mt-28 px-4 py-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 print:hidden">
        Hecho por la comunidad <strong>JujuyDev</strong> · Cada peso, con su boleta.
      </footer>
    </div>
  )
}
