import { useEffect, useRef, useState } from 'react'
import { fromKey } from '../coach/days.ts'

export interface Point {
  day: string
  value: number
}

const H = 190
const PAD = { left: 34, right: 40, top: 14, bottom: 26 }
const SHORT = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
const label = (day: string) => SHORT.format(fromKey(day)).replace('.', '')

/** Uma série, 0 a 100, com a linha da meta. Mostra valores ao passar o dedo, o mouse ou as setas. */
export function LineChart({ points, goal, name }: { points: Point[]; goal: number; name: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(520)
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(Math.max(260, e!.contentRect.width)))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])

  const first = fromKey(points[0]!.day).getTime()
  const span = Math.max(1, fromKey(points.at(-1)!.day).getTime() - first)
  const x = (p: Point) => PAD.left + ((fromKey(p.day).getTime() - first) / span) * (width - PAD.left - PAD.right)
  const y = (v: number) => PAD.top + (1 - v / 100) * (H - PAD.top - PAD.bottom)
  const last = points.at(-1)!
  const nearest = (clientX: number) => {
    const px = clientX - box.current!.getBoundingClientRect().left
    return points.reduce((best, p, i) => (Math.abs(x(p) - px) < Math.abs(x(points[best]!) - px) ? i : best), 0)
  }
  const on = at !== null ? points[at] : undefined
  return (
    <div className="chart" ref={box}>
      <svg
        width={width} height={H} role="img" tabIndex={0}
        aria-label={`${name}: de ${points[0]!.value} em ${label(points[0]!.day)} para ${last.value} em ${label(last.day)}. Use as setas para ver cada dia.`}
        onPointerMove={(e) => setAt(nearest(e.clientX))}
        onPointerDown={(e) => setAt(nearest(e.clientX))}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          if (step) setAt(Math.max(0, Math.min(points.length - 1, (at ?? points.length - 1) + step)))
        }}
      >
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line className="grid-line" x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} />
            <text className="tick" x={PAD.left - 8} y={y(v) + 4} textAnchor="end">{v}</text>
          </g>
        ))}
        <line className="ref-line" x1={PAD.left} x2={width - PAD.right} y1={y(goal)} y2={y(goal)} />
        <text className="tick strong" x={PAD.left + 2} y={y(goal) - 6}>Domínio, {goal}</text>
        {on && <line className="cross" x1={x(on)} x2={x(on)} y1={PAD.top} y2={H - PAD.bottom} />}
        <polyline className="line" points={points.map((p) => `${x(p)},${y(p.value)}`).join(' ')} />
        {(on ? [on, last] : [last]).map((p, i) => <circle key={i} className="dot" cx={x(p)} cy={y(p.value)} r="5" />)}
        <text className="value" x={x(last) + 10} y={y(last.value) + 5}>{last.value}</text>
        <text className="tick" x={PAD.left} y={H - 6}>{label(points[0]!.day)}</text>
        <text className="tick" x={width - PAD.right} y={H - 6} textAnchor="end">{label(last.day)}</text>
      </svg>
      {on && (
        <div className="chart-tip" role="status" style={{ left: Math.max(56, Math.min(width - 56, x(on))), top: Math.max(0, y(on.value) - 58) }}>
          <strong>{on.value}</strong> {label(on.day)}
        </div>
      )}
    </div>
  )
}
