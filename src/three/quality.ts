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
  /** Malhas leves também à vista; nas sombras elas são sempre leves. */
  light: boolean
  /** Lado máximo das texturas. */
  texture: number
  /** Verniz, veludo da pele e relevo fino. */
  rich: boolean
}

const LEVELS: Quality[] = [
  { level: 0, pixels: 2.4e6, dpr: 2, shadow: 2048, ribbons: 9, light: false, texture: 1024, rich: true },
  { level: 1, pixels: 1.1e6, dpr: 1.35, shadow: 1024, ribbons: 6, light: true, texture: 512, rich: true },
  { level: 2, pixels: 0.6e6, dpr: 1, shadow: 0, ribbons: 4, light: true, texture: 512, rich: false },
]

/** Celular com pouca memória já começa um degrau abaixo, em vez de engasgar nos primeiros segundos. O navegador que não diz começa no melhor. */
const modest = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 && matchMedia('(pointer: coarse)').matches
/** O que o aparelho aguentou vale para as próximas telas. */
let known: number | null = null
/** Para fotos e testes: `localStorage.qualidade3d` de 0 a 2 fixa o nível e desliga o detector. */
const pinned = () => {
  const v = localStorage.getItem('qualidade3d')
  return v === null ? null : Math.max(0, Math.min(2, Number(v) || 0))
}
export const isPinned = () => pinned() !== null
export const startLevel = () => pinned() ?? (known ??= modest() ? 1 : 0)
export const qualityOf = (level: number) => LEVELS[level]!

/** Segundos por quadro que ainda se veem fluidos, e o que nem no nível mais simples se aceita. */
const [SMOOTH, STUCK] = [0.024, 0.05]
/** Economia de bateria prende a tela em 30 quadros: baixar a qualidade não muda nada, então não se baixa por isso. */
let capped = false

/** Nível seguinte a partir da média medida, ou `null` para trocar pelo desenho. `before` é a média que fez baixar o último degrau. */
export function judge(level: number, average: number, before: number | null): number | null {
  if (before !== null && average > before * 0.9 && average < 0.04) {
    capped = true
    known = level - 1
  } else if (average > (capped || level === LEVELS.length - 1 ? STUCK : SMOOTH)) {
    if (level === LEVELS.length - 1) return null
    known = level + 1
  } else return level
  return known
}
/** Só para os testes: esquece o que o aparelho aguentou. */
export const forget = () => {
  known = null
  capped = false
}
export const dprFor = (q: Quality, width: number, height: number) =>
  Math.max(0.75, Math.min(q.dpr, devicePixelRatio, Math.sqrt(q.pixels / Math.max(1, width * height))))

export const QualityContext = createContext<Quality>(LEVELS[0]!)
export const useQuality = () => useContext(QualityContext)
