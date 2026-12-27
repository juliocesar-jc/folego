import { useEffect, useRef, useState } from 'react'
import WALLS from '../assets/vitrine.json'
import { INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import { sing } from './sing.ts'
import './showcase.css'

/** Larga: instrumento à direita do texto. Alta: instrumento em cima, texto embaixo. */
type Shape = 'larga' | 'alta'
const files = import.meta.glob<string>('../assets/vitrine-*.webp', { eager: true, import: 'default' })
const main = (of: InstrumentId, shape: Shape) => files[`../assets/vitrine-${of}-${shape}.webp`]
/** Mesma condição do CSS que põe o texto ao lado do instrumento. */
const WIDE = '(orientation: landscape), (min-width: 900px)'
const SIZE: Record<Shape, [number, number]> = { larga: [1920, 912], alta: [860, 900] }
const shapeNow = (): Shape => (matchMedia(WIDE).matches ? 'larga' : 'alta')

/** Cor da parede, em que a imagem termina nas quatro bordas: pinte com ela a seção que recebe a vitrine. */
export const SHOWCASE_EDGE: Record<InstrumentId, string> = { gaita: WALLS.gaita.edge, flauta: WALLS.flauta.edge, escaleta: WALLS.escaleta.edge }

/** Deixa a foto do instrumento pronta antes de trocar de sala. */
export async function primeShowcase(of: InstrumentId) {
  const photo = Object.assign(new Image(), { src: main(of, shapeNow()) })
  await photo.decode().catch(() => undefined)
}

// ---------------------------------------------------------------- quadros

interface Frames { box: [number, number, number, number]; list: ImageBitmap[] }
interface Shelf { frames: Promise<Frames>; users: number; drop?: number }
const shelves = new Map<string, Shelf>()

/** Baixa o pacote e abre os quadros aos poucos, sem travar a tela. */
async function unpack(key: string): Promise<Frames> {
  const res = await fetch(`/vitrine/v2/${key}.pack`)
  if (!res.ok) throw new Error(`vitrine ${res.status}`)
  const bytes = await res.arrayBuffer()
  const head = new DataView(bytes).getUint32(0, true)
  const { box, sizes } = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, head))) as { box: Frames['box']; sizes: number[] }
  const list: ImageBitmap[] = []
  let at = 4 + head
  for (const size of sizes) {
    list.push(await createImageBitmap(new Blob([new Uint8Array(bytes, at, size)], { type: 'image/avif' })))
    at += size
  }
  return { box, list }
}

/** Várias telas mostram o mesmo instrumento: os quadros são um só, e saem da memória quando ninguém usa. */
function borrow(key: string) {
  let shelf = shelves.get(key)
  if (!shelf) shelves.set(key, (shelf = { frames: unpack(key), users: 0 }))
  const mine = shelf
  mine.users++
  clearTimeout(mine.drop)
  mine.frames.catch(() => { if (shelves.get(key) === mine) shelves.delete(key) })
  return {
    frames: mine.frames,
    giveBack: () => {
      if (--mine.users) return
      mine.drop = window.setTimeout(() => {
        shelves.delete(key)
        mine.frames.then((f) => f.list.forEach((b) => b.close()), () => {})
      }, 20_000)
    },
  }
}

/** Os três quadros principais ficam decodificados: trocar de instrumento nunca mostra um vazio. */
const INSTRUMENT_IDS = Object.keys(INSTRUMENTS) as InstrumentId[]
const kept = new Map<string, HTMLImageElement>()
function keep(src: string) {
  if (kept.has(src)) return
  const img = new Image()
  img.src = src
  kept.set(src, img)
  img.decode().catch(() => kept.delete(src))
}

const idle = (run: () => void) => {
  if ('requestIdleCallback' in window) {
    const id = requestIdleCallback(run, { timeout: 4000 })
    return () => cancelIdleCallback(id)
  }
  const id = setTimeout(run, 900)
  return () => clearTimeout(id)
}
const saving = () => {
  const net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  return !!net?.saveData || /2g/.test(net?.effectiveType ?? '')
}
const greeted = new Set<string>()

// ---------------------------------------------------------------- vitrine

/** O instrumento na galeria, sob o facho de luz: gira com o ponteiro ou o dedo e responde ao toque com uma frase. */
export function Showcase({ of, view }: { of: InstrumentId; view: 'hero' | 'band' }) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const kick = useRef(() => {})
  const [shape, setShape] = useState(shapeNow)

  useEffect(() => {
    const media = matchMedia(WIDE)
    const change = () => setShape(shapeNow())
    change()
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])

  useEffect(() => idle(() => INSTRUMENT_IDS.forEach((i) => { const src = main(i, shape); if (src) keep(src) })), [shape])

  useEffect(() => {
    const box = root.current!, sheet = canvas.current!, grip = button.current!, picture = box.querySelector('img')!
    const area = box.parentElement ?? box
    const pen = sheet.getContext('2d')!
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    let frames: Frames | null = null
    let loan: ReturnType<typeof borrow> | null = null
    let gone = false, seen = false, raf = 0, last = 0, shown = -1
    // Posição de -1 a 1; 0 é a pose principal, a mesma da imagem.
    let p = 0, v = 0, aim = 0, scroll = 0, loose = 0
    let hold: { id: number; x: number; from: number; moved: number } | null = null
    let glide = false

    const draw = () => {
      if (!frames) return
      const mid = frames.list.length >> 1
      const i = Math.round(mid - Math.max(-1, Math.min(1, p)) * mid)
      if (i === shown) return
      const [x, y, w, h] = frames.box, k = sheet.width / SIZE[shape][0], m = sheet.height / SIZE[shape][1]
      // Na pose principal o desenho vem da própria imagem, na mesma caixa e com o mesmo filtro: a troca não aparece.
      if (shown < 0 || i === mid) pen.drawImage(picture, 0, 0, sheet.width, sheet.height)
      if (i !== mid) pen.drawImage(frames.list[i]!, x * k, y * m, w * k, h * m)
      if (shown < 0) sheet.dataset.on = ''
      shown = i
    }
    const fit = () => {
      if (!frames) return
      const r = sheet.getBoundingClientRect(), d = devicePixelRatio
      if (!r.width) return
      // Mesma conta que o navegador faz para encaixar a imagem nos pixels da tela.
      const cw = Math.round(r.right * d) - Math.round(r.left * d), ch = Math.round(r.height * d)
      if (sheet.width === cw && sheet.height === ch && shown >= 0) return
      sheet.width = cw; sheet.height = ch
      pen.imageSmoothingQuality = 'high'
      shown = -1
      draw()
    }

    const step = (now: number) => {
      raf = 0
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016)
      last = now
      const goal = Math.max(-1, Math.min(1, aim + scroll))
      if (hold) {
        // O dedo manda: a mola curta só tira a tremida.
        v += (520 * (aim - p) - 40 * v) * dt
      } else if (glide) {
        v *= Math.exp(-2.6 * dt)
        if (Math.abs(p) > 1) v += (-90 * (p - Math.sign(p)) - 12 * v) * dt
        else if (Math.abs(v) < 0.02) { glide = false; aim = p - scroll }
      } else {
        loose = Math.max(0, loose - dt)
        v += (44 * (goal - p) - (loose ? 3.4 : 12) * v) * dt
      }
      p += v * dt
      draw()
      if (hold || glide || loose || Math.abs(v) > 0.004 || Math.abs(goal - p) > 0.004) run()
    }
    const run = () => {
      if (raf || !frames || !seen || gone) return
      if (!last || performance.now() - last > 100) last = performance.now()
      raf = requestAnimationFrame(step)
    }
    const push = (power: number) => {
      if (!frames || calm.matches) return
      glide = false; loose = 1.5
      v += (p > 0.4 ? -1 : 1) * power
      run()
    }
    kick.current = () => { void load(); push(5.5) }

    const load = async () => {
      if (loan || gone || calm.matches || saving()) return
      loan = borrow(`${of}-${shape}`)
      try {
        const got = await loan.frames
        await picture.decode().catch(() => {})
        if (gone) return
        frames = got
        fit()
        // Um balanço só, na primeira vez, conta que ele se mexe.
        if (!greeted.has(of)) { greeted.add(of); push(2.4) } else run()
      } catch { /* sem os quadros fica a imagem, que já basta */ }
    }

    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || hold) return
      const r = area.getBoundingClientRect(), g = grip.getBoundingClientRect()
      const mid = g.left + g.width / 2
      glide = false
      aim = Math.max(-1, Math.min(1, (e.clientX - mid) / Math.max(1, e.clientX < mid ? mid - r.left : r.right - mid))) * 0.9
      run()
    }
    const out = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !hold) { aim = 0; run() } }
    const down = (e: PointerEvent) => {
      if (!frames || e.button) return
      hold = { id: e.pointerId, x: e.clientX, from: p, moved: 0 }
      aim = p; glide = false; loose = 0
      grip.dataset.held = ''
      grip.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!hold || e.pointerId !== hold.id) return
      const dx = e.clientX - hold.x
      hold.moved = Math.max(hold.moved, Math.abs(dx))
      const raw = hold.from + dx / (grip.clientWidth * 0.42)
      // Nas pontas o giro resiste, como uma peça no fim do curso.
      aim = Math.abs(raw) > 1 ? Math.sign(raw) * (1 + Math.tanh(Math.abs(raw) - 1) * 0.12) : raw
      run()
    }
    const up = (e: PointerEvent) => {
      if (!hold || e.pointerId !== hold.id) return
      const dragged = hold.moved > 6
      hold = null
      delete grip.dataset.held
      if (dragged) { grip.dataset.dragged = ''; setTimeout(() => delete grip.dataset.dragged, 0) }
      if (dragged && e.pointerType !== 'mouse') glide = true
      else if (e.pointerType !== 'mouse') aim = p
      run()
    }
    const scrolled = () => {
      const r = area.getBoundingClientRect()
      scroll = Math.max(-0.35, Math.min(0, (r.top + window.scrollY > r.height ? 0 : r.top / r.height) * 0.45))
      run()
    }

    const eye = new IntersectionObserver(([e]) => {
      seen = e!.isIntersecting
      if (!seen) { cancelAnimationFrame(raf); raf = 0; return }
      cancel ??= idle(() => void load())
      run()
    })
    let cancel: (() => void) | null = null
    const size = new ResizeObserver(fit)
    eye.observe(box); size.observe(box)
    area.addEventListener('pointermove', over); area.addEventListener('pointerleave', out)
    grip.addEventListener('pointerdown', down); grip.addEventListener('pointermove', move)
    grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up)
    window.addEventListener('scroll', scrolled, { passive: true })
    return () => {
      gone = true
      cancelAnimationFrame(raf); cancel?.(); loan?.giveBack()
      eye.disconnect(); size.disconnect()
      delete sheet.dataset.on
      area.removeEventListener('pointermove', over); area.removeEventListener('pointerleave', out)
      grip.removeEventListener('pointerdown', down); grip.removeEventListener('pointermove', move)
      grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up)
      window.removeEventListener('scroll', scrolled)
    }
  }, [of, shape])

  const [w, h] = SIZE[shape]
  return (
    <div ref={root} className={`showcase in-${view} ${shape}`} style={{ backgroundColor: SHOWCASE_EDGE[of] }}>
      <div className="showcase-set">
        <div className="showcase-art">
          <img key={`${of}${shape}`} src={main(of, shape)} width={w} height={h} alt="" decoding="sync" fetchPriority="high" draggable={false} />
          <canvas ref={canvas} key={`c${of}${shape}`} aria-hidden="true" />
          <button ref={button} type="button" aria-label={`Ouvir ${INSTRUMENTS[of].the}`} onClick={(e) => {
            if (e.currentTarget.dataset.dragged !== undefined) return
            kick.current()
            void sing(of)
          }} />
        </div>
      </div>
    </div>
  )
}
