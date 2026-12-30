import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAudio } from '../audio/context.ts'
import type { Song } from '../music/song.ts'
import { usePlayer } from '../player.tsx'
import { openTake, RUN_UP, Together, wave, type Take } from '../practice/takes.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { takeTurn } from '../sounding.ts'
import type { Recording } from '../store/db.ts'
import { Icon } from './Icon.tsx'
import { Tip } from './Tip.tsx'
import './before-after.css'

interface Props {
  song: Song
  /** Da mais antiga para a mais nova. */
  list: Recording[]
  onRemove: (r: Recording) => void
}

const DAY = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' })
const TIME = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
const EXTENSION: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/wav': 'wav' }

/** As gravações antigas não guardaram onde a música começa: era sempre depois de um compasso de contagem. */
const leadOf = (r: Recording, song: Song) => r.lead ?? 0.15 + (song.beatsPerBar * 60) / song.bpm

/** Cada fatia da onda, em pixels: uma barra e o espaço dela. */
const BAR = 4

type Opened = Take & { samples: Float32Array }

/** A onda como um desenho só: barras arredondadas, iguais para cima e para baixo. */
function Wave({ peaks }: { peaks: number[] }) {
  const d = useMemo(() => peaks.map((p, i) => {
    const h = Math.max(1, p * 47)
    return `M${i * BAR + 1.5} ${50 - h}V${50 + h}`
  }).join(''), [peaks])
  return <svg className="take-wave" viewBox={`0 0 ${peaks.length * BAR} 100`} preserveAspectRatio="none" aria-hidden="true"><path d={d} /></svg>
}

/**
 * A gravação mais antiga e a mais nova correndo juntas. As duas tocam ao mesmo tempo, com uma no mudo,
 * e trocar não para a música: a diferença aparece no meio da mesma frase.
 */
export function BeforeAfter({ song, list, onRemove }: Props) {
  const [other, setOther] = useState<string | null>(null)
  const after = list.find((r) => r.id === other && r !== list[0]) ?? list.at(-1)!
  const pair = useMemo(() => (list.length > 1 ? [list[0]!, after] : [after]), [list, after])
  const [heard, setHeard] = useState(pair.length - 1)
  const which = Math.min(heard, pair.length - 1)
  const [opened, setOpened] = useState<{ pair: Recording[]; takes: Opened[] } | null>(null)
  const [broken, setBroken] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [width, setWidth] = useState(0)
  const sound = useRef<Together | null>(null)
  const lanes = useRef<HTMLDivElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  const { close } = usePlayer()

  useEffect(() => {
    const size = new ResizeObserver(([e]) => setWidth(Math.round(e!.contentRect.width)))
    size.observe(lanes.current!)
    return () => size.disconnect()
  }, [])

  // Um contexto sem saída só para ler o arquivo: o do app só pode nascer de um toque.
  useEffect(() => {
    let on = true
    setBroken(false)
    const reader = new OfflineAudioContext(1, 1, 48000)
    Promise.all(pair.map((r) => openTake(reader, r.audio, leadOf(r, song)))).then((takes) => on && setOpened({ pair, takes }), () => on && setBroken(true))
    return () => { on = false }
  }, [pair, song])

  const takes = opened?.pair === pair ? opened.takes : null
  const length = takes ? Math.max(1, ...takes.map((t) => Math.min(t.sound.duration - t.lead, (song.beats * 60) / song.bpm + 0.5))) : 1
  const count = Math.floor(width / BAR)
  const waves = useMemo(() => {
    const all = count ? takes?.map((t) => wave(t.samples, t.sound.sampleRate, t.lead - RUN_UP, t.lead + length, count, t.gain)) : undefined
    // A mesma régua para as duas, com o pico mais alto encostando na borda.
    const top = Math.max(0.01, ...(all?.flat() ?? []))
    return all?.map((peaks) => peaks.map((p) => p / top))
  }, [takes, length, count])

  /** Onde a música está, mesmo parada: é daqui que o próximo toque sai. */
  const at = useRef(-RUN_UP)
  const show = useCallback((now: number) => {
    at.current = now
    lanes.current?.style.setProperty('--at', String(Math.max(0, Math.min(1, (now + RUN_UP) / (length + RUN_UP)))))
    if (slider.current) {
      slider.current.value = String(now)
      slider.current.setAttribute('aria-valuetext', `${clock(now)} de ${clock(length)}`)
    }
  }, [length])
  const pause = useCallback(() => {
    sound.current?.pause()
    setPlaying(false)
  }, [])
  // Trocou de gravação, ou saiu da tela: o som antigo não pode continuar.
  useEffect(() => {
    show(-RUN_UP)
    return () => {
      sound.current?.pause()
      sound.current = null
      setPlaying(false)
    }
  }, [takes, show])
  useEffect(() => {
    const hide = () => document.visibilityState === 'hidden' && pause()
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [pause])

  useWakeLock(playing)

  const play = async () => {
    if (!takes) return
    close()
    const context = await getAudio()
    takeTurn(pause)
    sound.current ??= new Together(context, takes, length)
    if (at.current >= length - 0.1) show(-RUN_UP)
    sound.current.play(at.current, which)
    setPlaying(true)
  }
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      const s = sound.current
      if (!s) return
      show(s.position)
      if (s.done) {
        pause()
        return show(-RUN_UP)
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [playing, pause, show])
  const hear = (i: number) => {
    setHeard(i)
    sound.current?.hear(i)
  }
  const seek = (to: number) => {
    show(to)
    if (playing) void play()
  }
  const download = (r: Recording) => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(r.audio)
    link.download = `${song.title}, ${new Date(r.at).toLocaleDateString('en-CA')}.${EXTENSION[r.audio.type.split(';')[0]!] ?? 'audio'}`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  }

  const names = pair.length > 1 ? ['Antes', after === list.at(-1) ? 'Agora' : 'Depois'] : ['Sua gravação']
  const sameDay = new Set(list.map((r) => DAY.format(r.at))).size < list.length
  const when = (r: Recording) => (sameDay ? `${DAY.format(r.at)}, ${TIME.format(r.at)}` : DAY.format(r.at))
  return (
    <div className="takes">
      <div className="take-lanes" ref={lanes} data-count={pair.length}>
        {pair.map((r, i) => (
          <div key={r.id} className={`take-lane ${i === which ? 'heard' : ''}`}>
            <p>{pair.length > 1 ? <><strong>{names[i]}</strong> <span>{when(r)}</span></> : <strong>{when(r)}</strong>} <b><span className="unseen">nota </span>{r.score}</b></p>
            <div className="take-box">
              {waves?.[i] && <><Wave peaks={waves[i]!} /><span className="take-past"><Wave peaks={waves[i]!} /></span></>}
              <i className="take-head" aria-hidden="true" />
            </div>
          </div>
        ))}
        <input ref={slider} type="range" min={-RUN_UP} max={length} step="0.1" defaultValue={-RUN_UP} disabled={!takes} aria-label="Posição na música" onInput={(e) => seek(Number(e.currentTarget.value))}
          onPointerDown={(e) => {
            // Tocar na onda da outra já passa para ela.
            const box = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.matches('.take-lane'))
            const i = box ? [...lanes.current!.querySelectorAll('.take-lane')].indexOf(box) : -1
            if (i >= 0) hear(i)
          }} />
      </div>
      {broken && <p className="problem" role="alert">Este navegador não abriu uma das gravações. Baixe o arquivo para ouvir em outro aplicativo.</p>}
      <div className="take-go">
        <button className="primary take-play" disabled={!takes} onClick={() => (playing ? pause() : void play())}><Icon name={playing ? 'pause' : 'play'} fill />{playing ? 'Pausar' : 'Ouvir'}</button>
        {pair.length > 1 && (
          <div className="segmented" role="group" aria-label="Qual gravação ouvir">
            {names.map((name, i) => <button key={name} aria-pressed={i === which} onClick={() => hear(i)}>{name}</button>)}
          </div>
        )}
      </div>
      <details className="take-all">
        <summary>{list.length === 1 ? 'Guardar ou apagar' : `Todas as ${list.length} gravações`}</summary>
        <ul>
          {list.toReversed().map((r) => (
            <li key={r.id}>
              <span className="mode-ring" style={{ '--score': `${r.score}%` } as React.CSSProperties} aria-hidden="true">{r.score}</span>
              <span className="take-when"><strong>{when(r)}</strong><small>{r === list[0] && list.length > 1 ? 'A primeira' : r === after && list.length > 2 ? 'Na comparação' : r === list.at(-1) ? 'A mais nova' : `Nota ${r.score}`}</small></span>
              <span className="take-do">
                {list.length > 2 && r !== list[0] && r !== after && <button className="quiet" onClick={() => { setOther(r.id); setHeard(1) }}>Comparar</button>}
                <Tip text="Baixar"><button className="round" aria-label={`Baixar a gravação de ${when(r)}`} onClick={() => download(r)}><Icon name="download" /></button></Tip>
                <Tip text="Apagar"><button className="round" aria-label={`Apagar a gravação de ${when(r)}`} onClick={() => confirm(`Apagar a gravação de ${when(r)}? Não dá para desfazer.`) && onRemove(r)}><Icon name="trash" /></button></Tip>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
