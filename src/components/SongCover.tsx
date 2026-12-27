import { useEffect, useMemo, useRef, useState } from 'react'
import { artOf, artOfKnown, type Artwork } from '../library/artwork.ts'
import type { Song } from '../music/song.ts'
import { usePlaying, type Playing } from '../playing.ts'

/** O que a capa precisa: serve para uma música inteira ou só para a linha do índice. */
export type CoverOf = Pick<Song, 'id' | 'style' | 'title' | 'author'>
type Size = 'row' | 'card' | 'big'
/** Largura em que a capa aparece: o navegador escolhe o arquivo pequeno ou o grande. */
const SIZES: Record<Size, string> = { row: '64px', card: '210px', big: '460px' }

/** A obra em um quadrado. A cor de fundo é a da própria obra: nunca há um clarão branco enquanto ela chega. */
export function Art({ of, size = 'card' }: { of: Artwork; size?: Size }) {
  return (
    <img
      src={`/arte/p/${of.id}.webp`} srcSet={`/arte/p/${of.id}.webp 200w, /arte/${of.id}.webp 640w`} sizes={SIZES[size]}
      width="640" height="640" alt="" draggable={false} loading={size === 'big' ? 'eager' : 'lazy'} style={{ background: of.ground }}
    />
  )
}

/** Capa de disco: uma obra de museu escolhida para a música. Tocando, a melodia passa na base da capa. */
export function SongCover({ song, size = 'card' }: { song: CoverOf; size?: Size }) {
  const live = usePlaying(song.id)
  const art = artOf(song)
  return <span className="cover" aria-hidden="true"><Art of={art} size={size} />{live && <Melody live={live} spot={art.spot} />}</span>
}

/** Música que o app conhece de nome: a capa existe, as notas ainda não. */
export function Sleeve({ title, artist, size = 'card' }: { title: string; artist: string; size?: Size }) {
  return <span className="cover" aria-hidden="true"><Art of={artOfKnown(title, artist)} size={size} /></span>
}

const [W, H, LANES] = [160, 40, 6]

/** Comprimento é duração, altura é a nota. Acende nota por nota e vira a página junto com a música. */
function Melody({ live, spot }: { live: Playing; spot: string }) {
  const { song } = live
  const [page, setPage] = useState(0)
  const drawing = useRef<SVGSVGElement>(null)
  const span = song.beatsPerBar * Math.max(2, Math.round(9 / song.beatsPerBar))
  const from = page * span
  const bars = useMemo(() => {
    const part = song.notes.filter((n) => n.start >= from && n.start < from + span)
    if (!part.length) return []
    const low = Math.min(...part.map((n) => n.midi))
    const high = Math.max(...part.map((n) => n.midi))
    const [unit, lane] = [(W - 12) / span, H / (LANES + 2)]
    return part.map((n) => ({
      at: n.start, until: n.start + n.beats, x: 6 + (n.start - from) * unit, w: Math.max(lane, n.beats * unit - 1.6),
      y: H - lane * 2 - ((n.midi - low) / Math.max(1, high - low)) * lane * (LANES - 1), h: lane,
    }))
  }, [song, span, from])
  useEffect(() => {
    let frame = 0
    const tick = () => {
      const t = live.at()
      setPage(Math.floor(t / span))
      bars.forEach((b, i) => {
        const state = t < b.at ? 'next' : t < b.until ? 'now' : 'past'
        const el = drawing.current?.children[i] as SVGElement | undefined
        if (el && el.dataset.at !== state) el.dataset.at = state
      })
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [live, span, bars])
  return (
    <svg className="melody" ref={drawing} viewBox={`0 0 ${W} ${H}`} style={{ '--spot': spot } as React.CSSProperties}>
      {bars.map((b, i) => <rect key={`${from}/${i}`} x={b.x} y={b.y} width={b.w} height={b.h} rx="1.2" />)}
    </svg>
  )
}
