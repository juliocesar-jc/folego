/** Velocidades do Ritmo lento, em fração do andamento da música. */
export const SPEEDS = [0.5, 0.6, 0.7, 0.8, 0.9, 1] as const
export const USUAL = 0.6
const KEY = 'folego:velocidades'
/** Só as últimas: ninguém volta ao ritmo que usou em outra música há um ano. */
const KEEP = 60

const isSpeed = (v: unknown): v is number => SPEEDS.some((s) => s === v)
function read(): [string, number][] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((e): e is [string, number] => Array.isArray(e) && typeof e[0] === 'string' && isSpeed(e[1])) : []
  } catch { return [] }
}

/** A última velocidade escolhida para esta música, neste aparelho e neste instrumento. */
export const speedOf = (song: string): number => read().find(([id]) => id === song)?.[1] ?? USUAL
export function rememberSpeed(song: string, speed: number) {
  try { localStorage.setItem(KEY, JSON.stringify([[song, speed], ...read().filter(([id]) => id !== song)].slice(0, KEEP))) } catch { /* Sem espaço, só não lembra. */ }
}
/** A velocidade que veio no endereço: "vel=0.8". */
export function speedFrom(options: string): number | undefined {
  const v = Number(new URLSearchParams(options).get('vel'))
  return isSpeed(v) ? v : undefined
}
/** O degrau de cima, ou null no andamento normal. */
export const faster = (speed: number): number | null => SPEEDS.find((s) => s > speed + 0.01) ?? null
export const percent = (speed: number) => `${Math.round(speed * 100)}%`
