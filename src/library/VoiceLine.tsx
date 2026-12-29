import { useEffect, useRef } from 'react'
import { HOP } from '../audio/contour.ts'
import { DOUBT } from '../audio/melody.ts'
import type { Written } from '../audio/written.ts'

/** Um ponto da linha: quando e que altura, em semitons. null é silêncio. */
export interface Point {
  at: number
  midi: number | null
}

/** Segundos de voz que cabem na tela. */
const SPAN = 6
/** Semitons que cabem na altura, no mínimo: linha de quem canta uma nota só não pode ocupar a tela inteira. */
const ROOM = 15

/** Prepara a tela para a densidade do aparelho e devolve o tamanho em pixels de CSS. */
function sized(canvas: HTMLCanvasElement) {
  const { clientWidth: width, clientHeight: height } = canvas
  const ratio = Math.min(3, devicePixelRatio)
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }
  const pen = canvas.getContext('2d')!
  pen.setTransform(ratio, 0, 0, ratio, 0, 0)
  pen.clearRect(0, 0, width, height)
  return { pen, width, height }
}

function trace(pen: CanvasRenderingContext2D, points: Point[], x: (at: number) => number, y: (midi: number) => number) {
  pen.beginPath()
  let last: Point | null = null
  for (const p of points) {
    if (p.midi === null) {
      last = null
      continue
    }
    // Salto grande de um quadro para o outro é nota nova, não deslize: a linha recomeça.
    if (!last || Math.abs(last.midi! - p.midi) > 1.2 || p.at - last.at > 0.12) pen.moveTo(x(p.at), y(p.midi))
    else pen.lineTo(x(p.at), y(p.midi))
    last = p
  }
  pen.stroke()
}

/** A voz ao vivo: a linha sai da direita e sobe e desce com a altura. */
export function LiveLine({ points, now }: { points: { current: Point[] }; now: () => number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let frame = 0
    let middle: number | null = null
    const paint = () => {
      frame = requestAnimationFrame(paint)
      const { pen, width, height } = sized(canvas.current!)
      const time = now()
      const seen = points.current.filter((p) => p.at > time - SPAN)
      const heard = seen.flatMap((p) => (p.midi === null ? [] : [p.midi]))
      const room = heard.length ? Math.max(ROOM, Math.max(...heard) - Math.min(...heard) + 5) : ROOM
      const target = heard.length ? (Math.max(...heard) + Math.min(...heard)) / 2 : middle
      // A janela acompanha a voz devagar, para a linha não pular.
      middle = middle === null ? target : target === null ? middle : middle + (target - middle) * 0.06
      const head = width * 0.82
      const x = (at: number) => head - ((time - at) / SPAN) * head
      const y = (midi: number) => height / 2 - ((midi - (middle ?? 60)) / room) * height
      pen.strokeStyle = '#ffffff14'
      pen.lineWidth = 1
      const from = Math.floor((middle ?? 60) - room / 2)
      for (let m = from; m <= from + room + 1; m++) {
        pen.beginPath()
        pen.moveTo(0, Math.round(y(m)) + 0.5)
        pen.lineTo(width, Math.round(y(m)) + 0.5)
        pen.stroke()
      }
      pen.lineCap = pen.lineJoin = 'round'
      pen.strokeStyle = '#ffc629'
      pen.lineWidth = Math.max(5, Math.min(9, height / 44))
      trace(pen, seen, x, y)
      const last = seen.at(-1)
      if (last?.midi != null && time - last.at < 0.15) {
        pen.fillStyle = '#fff'
        pen.beginPath()
        pen.arc(head, y(last.midi), pen.lineWidth * 1.35, 0, 7)
        pen.fill()
      }
    }
    paint()
    return () => cancelAnimationFrame(frame)
  }, [points, now])
  return <canvas ref={canvas} className="voice-line" aria-hidden="true" />
}

/** O que foi escutado: a linha da voz por cima das notas em que ela virou. */
export function HeardLine({ written, lit }: { written: Written; lit: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const paint = () => {
      const { pen, width, height } = sized(canvas.current!)
      const { notes, frames, tuning } = written
      const [first, final] = [notes[0]!.from, notes.at(-1)!.to]
      const midis = notes.map((n) => n.midi)
      const [low, high] = [Math.min(...midis) - 2, Math.max(...midis) + 2]
      const x = (at: number) => 4 + ((at - first) / (final - first)) * (width - 8)
      const y = (midi: number) => height - ((midi - low) / (high - low)) * height
      const thick = Math.min(24, (height / (high - low)) * 0.95)
      /** Dúvidas coladas dividem uma interrogação, para dar para ver cada contorno. */
      let asked = -Infinity
      const tight = (i: number, step: number) => { const o = notes[i + step]; return !!o && o.sure < DOUBT && Math.abs((o.from + o.to - notes[i]!.from - notes[i]!.to) / 2) * (width - 8) / (final - first) < 22 }
      notes.forEach((n, i) => {
        pen.fillStyle = i === lit ? '#ffc629' : '#ffffff40'
        pen.beginPath()
        pen.roundRect(x(n.from), y(n.midi) - thick / 2, Math.max(3, x(n.to) - x(n.from) - 1.5), thick, 3)
        pen.fill()
        if (n.sure >= DOUBT) return
        // Dúvida tem forma, não só cor: contorno tracejado e uma interrogação.
        pen.strokeStyle = '#fff'
        pen.lineWidth = 1.5
        pen.setLineDash([4, 3])
        pen.beginPath()
        // Nota curta vira um risco: o contorno tem largura mínima para aparecer.
        const own = x(n.to) - x(n.from)
        const wide = tight(i, -1) || tight(i, 1) ? Math.max(4, own - 1) : Math.max(14, own + 6)
        pen.roundRect((x(n.from) + x(n.to) - wide) / 2, y(n.midi) - thick / 2 - 3, wide, thick + 6, 5)
        pen.stroke()
        pen.setLineDash([])
        const middle = (x(n.from) + x(n.to)) / 2
        if (middle - asked < 22) return
        asked = middle
        pen.fillStyle = '#fff'
        pen.font = '700 14px sans-serif'
        pen.textAlign = 'center'
        pen.fillText('?', middle, Math.max(12, y(n.midi) - thick / 2 - 7))
      })
      pen.lineCap = pen.lineJoin = 'round'
      pen.strokeStyle = '#ffffffd0'
      pen.lineWidth = 2
      // Desenha na afinação da pessoa, para a linha passar por dentro das notas.
      trace(pen, frames.map((f, i) => ({ at: i * HOP, midi: f.midi === null ? null : f.midi - tuning / 100 })).filter((p) => p.at >= first && p.at <= final), x, y)
    }
    paint()
    const watcher = new ResizeObserver(paint)
    watcher.observe(canvas.current!)
    return () => watcher.disconnect()
  }, [written, lit])
  return <canvas ref={canvas} className="voice-line" role="img" aria-label={`${written.notes.length} notas anotadas`} />
}
