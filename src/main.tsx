import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { appConfig } from './lib/runtimeConfig'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {appConfig.mode === 'error' ? (
      <main className="card mx-auto mt-10 max-w-xl space-y-2 p-6" role="alert">
        <h1 className="text-lg font-semibold">Kount no está configurado</h1>
        <p>{appConfig.message}</p>
      </main>
    ) : <App />}
  </StrictMode>,
)
