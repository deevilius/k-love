import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider, createHashRouter } from 'react-router-dom'
import '@fontsource-variable/nunito'
import '@fontsource/gowun-batang/400.css'
import '@fontsource/gowun-batang/700.css'
import './index.css'
import { installErrorLog } from './shared/diagnostics'
import { boot } from './db/boot'

installErrorLog()

// Die Oberfläche erscheint erst, wenn die Daten bereitstehen (Umzug/Reparatur beim Start)
const App = lazy(async () => {
  try {
    await boot()
  } catch (e) {
    console.error('Start der Datenhaltung fehlgeschlagen', e)
    // Nie mit einem falschen oder leeren Stand weiterarbeiten – lieber klar sagen, was los ist
    const msg = (e as Error).message ?? String(e)
    return {
      default: () => (
        <div className="mx-auto max-w-xl p-8 text-stone-700 dark:text-rose-100">
          <h1 className="mb-3 text-xl font-bold">K-Love konnte deine Daten nicht laden</h1>
          <p className="mb-2">Es wurde nichts gelöscht. Bitte starte K-Love neu. Wenn das wieder passiert, melde dich mit dieser Meldung:</p>
          <pre className="rounded bg-rose-50 p-3 text-sm whitespace-pre-wrap dark:bg-white/10">{msg}</pre>
        </div>
      ),
    }
  }
  return import('./app/App')
})

// Daten-Router (statt <HashRouter>), damit Formulare beim Verlassen nachfragen können (useBlocker)
const router = createHashRouter([
  {
    path: '*',
    element: (
      <Suspense fallback={null}>
        <App />
      </Suspense>
    ),
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
