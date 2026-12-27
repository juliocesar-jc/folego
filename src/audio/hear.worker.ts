import { writeDown, type Request } from './written.ts'

// Fora da tela principal: um minuto de música são milhões de contas.
self.onmessage = (e: MessageEvent<Request>) => {
  const written = writeDown(e.data, (done) => self.postMessage({ done }))
  self.postMessage({ written })
}
