import type { Plane } from './image.ts'
import { readSheet } from './read.ts'

// Fora da tela principal, para ela não travar enquanto a folha é lida.
self.onmessage = (e: MessageEvent<Plane>) => {
  self.postMessage(readSheet(e.data))
}
