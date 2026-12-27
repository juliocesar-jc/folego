import { createContext, useContext } from 'react'

/** 0 é o melhor. Cada degrau tira o que pesa mais e aparece menos. */
export interface Quality {
  level: 0 | 1 | 2
  /** Teto de pixels desenhados e de nitidez da tela. */
  pixels: number
  dpr: number
  /** Lado do mapa de sombras; zero desliga. */
  shadow: number
  /** Fitas de ar por furo. */
  ribbons: number
}

const LEVELS: Quality[] = [
  { level: 0, pixels: 2.4e6, dpr: 2, shadow: 2048, ribbons: 9 },
  { level: 1, pixels: 1.1e6, dpr: 1.35, shadow: 1024, ribbons: 6 },
  { level: 2, pixels: 0.6e6, dpr: 1, shadow: 0, ribbons: 4 },
]

/** O que o aparelho aguentou vale para as próximas telas. */
let known = 0
/** Para fotos e testes: `localStorage.qualidade3d` de 0 a 2 fixa o nível e desliga o detector. */
const pinned = () => {
  const v = localStorage.getItem('qualidade3d')
  return v === null ? null : Math.max(0, Math.min(2, Number(v) || 0))
}
export const isPinned = () => pinned() !== null
export const startLevel = () => pinned() ?? known
export const qualityOf = (level: number) => LEVELS[level]!
/** Próximo degrau, ou `null` quando não há mais o que tirar. */
export function lower(level: number): number | null {
  if (level >= LEVELS.length - 1) return null
  known = level + 1
  return known
}
export const dprFor = (q: Quality, width: number, height: number) =>
  Math.max(0.75, Math.min(q.dpr, devicePixelRatio, Math.sqrt(q.pixels / Math.max(1, width * height))))

export const QualityContext = createContext<Quality>(LEVELS[0]!)
export const useQuality = () => useContext(QualityContext)
