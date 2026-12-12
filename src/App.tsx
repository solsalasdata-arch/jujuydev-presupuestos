import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { PageMetadata } from './components/PageMetadata'
import { Loading, PublicReportLoading } from './components/States'
import { AuthProvider } from './context/AuthContext'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'

const OrganizerGuard = lazy(() => import('./pages/Organizer').then((m) => ({ default: m.OrganizerGuard })))
const OrganizerHome = lazy(() => import('./pages/Organizer').then((m) => ({ default: m.OrganizerHome })))
const OrganizerEvent = lazy(() => import('./pages/OrganizerEvent').then((m) => ({ default: m.OrganizerEvent })))
const PublicEvent = lazy(() => import('./pages/PublicEvent').then((m) => ({ default: m.PublicEvent })))

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="evento/:id" element={<Suspense fallback={<PublicReportLoading />}><PublicEvent /></Suspense>} />
            <Route path="organizador" element={
              <>
                <PageMetadata title="Organizador · JujuyDev" />
                <Suspense fallback={<Loading />}><OrganizerGuard /></Suspense>
              </>
            }>
              <Route index element={<OrganizerHome />} />
              <Route path="evento/:id" element={<OrganizerEvent />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
