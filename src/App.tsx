import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AuthProvider } from './context/AuthContext'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { OrganizerGuard, OrganizerHome } from './pages/Organizer'
import { OrganizerEvent } from './pages/OrganizerEvent'
import { PublicEvent } from './pages/PublicEvent'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="evento/:id" element={<PublicEvent />} />
            <Route path="organizador" element={<OrganizerGuard />}>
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
