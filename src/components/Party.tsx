import { useEffect, useState } from 'react'

const INK = ['#ffc629', '#ff7a4d', '#a5d6ff', '#7fe0a8', '#fff3d1', '#ff9aa8']

/** Papel picado: recortes simples que voam uma vez e somem. Só enfeite. */
export function Party({ pieces = 46 }: { pieces?: number }) {
  const [bits] = useState(() => Array.from({ length: pieces }, (_, i) => {
    const angle = Math.random() * Math.PI * 2
    const far = 22 + Math.random() * 46
    return {
      '--x': `${(Math.cos(angle) * far).toFixed(1)}vmax`,
      '--y': `${(Math.sin(angle) * far * 0.7 - 12).toFixed(1)}vmax`,
      '--turn': `${Math.round(Math.random() * 900 - 450)}deg`,
      '--wait': `${Math.round(Math.random() * 140)}ms`,
      '--ink': INK[i % INK.length],
      '--w': `${8 + Math.random() * 12}px`,
      '--h': `${8 + Math.random() * 16}px`,
      '--round': i % 3 ? '2px' : '50%',
    } as React.CSSProperties
  }))
  return <span className="party" aria-hidden="true">{bits.map((style, i) => <i key={i} style={style} />)}</span>
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Número que sobe até o valor. Quem usa leitor de tela ouve só o valor final. */
export function CountUp({ to, ms = 900 }: { to: number; ms?: number }) {
  const [now, setNow] = useState(() => (still() ? to : 0))
  useEffect(() => {
    if (still()) return setNow(to)
    let id = 0
    const start = performance.now()
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start) / ms))
      setNow(Math.round(to * (1 - (1 - p) ** 3)))
      if (p < 1) id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [to, ms])
  return <><span aria-hidden="true">{now}</span><span className="unseen">{to}</span></>
}
