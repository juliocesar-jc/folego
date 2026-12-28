import { useLayoutEffect } from 'react'
import { flushSync } from 'react-dom'
import { greet } from '../audio/greeting.ts'
import type { InstrumentId } from '../music/instrument.ts'
import { primeShowcase } from './Showcase.tsx'

const root = () => document.documentElement
/** A barra do celular acompanha a parede. */
export const paintBar = () => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root()).getPropertyValue('--wall').trim())

/** Enquanto a tela está aberta, a parede do app inteiro é a da obra da capa: página, guia em 3D e treino. */
export function useRoom(ground: string) {
  useLayoutEffect(() => {
    root().style.setProperty('--room', ground)
    root().dataset.room = ''
    paintBar()
    return () => {
      root().style.removeProperty('--room')
      delete root().dataset.room
      paintBar()
    }
  }, [ground])
}

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/** Trocar de instrumento é entrar em outra sala: ela se abre a partir do ponto tocado. */
export async function enterRoom(id: InstrumentId, from: Element, set: () => void) {
  if (root().dataset.inst !== id) void greet(id)
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || root().dataset.inst === id) return set()
  const { left, top, width, height } = from.getBoundingClientRect()
  // Com a foto já aberta, a sala nova não aparece vazia. Se ela demorar, a troca não espera.
  await Promise.race([primeShowcase(id), pause(220)])
  root().style.setProperty('--x', `${left + width / 2}px`)
  root().style.setProperty('--y', `${top + height / 2}px`)
  root().dataset.nav = 'sala'
  document.startViewTransition(() => flushSync(set)).ready.catch(() => undefined)
}
