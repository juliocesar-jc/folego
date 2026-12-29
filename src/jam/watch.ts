import { useEffect, useState } from 'react'

/** Sem andar por este tanto, a contagem parou. Dá tempo de o `keepAlive` religar o som antes. */
export const STALLED = 3000
const EVERY = 500
/**
 * O quanto a tela precisa ter avançado para valer. O atraso de saída que o aparelho informa oscila,
 * e com o relógio parado isso ainda mexe o desenho um pouco para lá e para cá.
 */
const STEP = 0.5

interface Watch {
  /** Até onde a tela de fato desenhou, em semínimas. */
  at: () => number
  /** Ainda está na contagem de entrada. */
  counting: () => boolean
  /** O máximo que uma contagem pode durar, em milissegundos, mesmo andando. */
  longest: number
  onStuck: () => void
  visible?: () => boolean
}

/**
 * Vigia o que a pessoa vê, e não o relógio do som: assim pega também o quadro que deixou de ser desenhado
 * e o atraso de saída absurdo. Avisa uma vez só.
 */
export function watchCount({ at, counting, longest, onStuck, visible = () => document.visibilityState === 'visible' }: Watch): () => void {
  let seen = at()
  let still = 0
  let count = 0
  let last = performance.now()
  const id = setInterval(() => {
    const now = performance.now()
    // A tela travada por um instante não é contagem parada: o quadro seguinte ainda nem foi desenhado.
    const step = Math.min(EVERY, now - last)
    last = now
    if (!visible()) return
    const here = at()
    if (here > seen + STEP) [seen, still] = [here, 0]
    else still += step
    count = counting() ? count + step : 0
    if (still < STALLED && count < longest) return
    clearInterval(id)
    onStuck()
  }, EVERY)
  return () => clearInterval(id)
}

/** A tela está escondida: quem conta no tempo para, e começa de novo quando ela volta. */
export function useAway(): boolean {
  const [away, setAway] = useState(() => document.visibilityState === 'hidden')
  useEffect(() => {
    const see = () => setAway(document.visibilityState === 'hidden')
    see()
    document.addEventListener('visibilitychange', see)
    return () => document.removeEventListener('visibilitychange', see)
  }, [])
  return away
}
