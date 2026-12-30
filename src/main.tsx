import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/mona-sans/wdth.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App.tsx'
import { Guard } from './components/Crash.tsx'
import { watchErrors } from './errors.ts'
import { receiveShared } from './shared.ts'
import './install.ts'
import './styles.css'
import './shop.css'
import './home.css'
import './ajustes.css'
import './stage.css'

watchErrors()
// A versão nova entra na próxima abertura, nunca no meio de um treino.
registerSW()
void navigator.storage?.persist?.()
receiveShared()

createRoot(document.getElementById('root')!).render(<StrictMode><Guard at="app" full><App /></Guard></StrictMode>)
