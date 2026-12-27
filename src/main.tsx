import '@fontsource-variable/figtree'
import '@fontsource-variable/gabarito'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App.tsx'
import './styles.css'

// A versão nova entra na próxima abertura, nunca no meio de um treino.
registerSW()
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
