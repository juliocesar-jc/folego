import { Back } from '../components/Back.tsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { LOW_HZ, lookAt, prepare, reach } from '../audio/contour.ts'
import { hearIt } from '../audio/hear.ts'
import type { Microphone } from '../audio/microphone.ts'
import { click } from '../audio/synth.ts'
import { Take } from '../audio/take.ts'
import type { Click, Written } from '../audio/written.ts'
import { Icon } from '../components/Icon.tsx'
import type { Song } from '../music/song.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import type { About, Draft } from './draft.ts'
import { HeardStage } from './HeardStage.tsx'
import type { Recording } from './recording.ts'
import { LiveLine, type Point } from './VoiceLine.tsx'
import './cantar.css'

interface Props {
  mic: Microphone
  about: About
  onWatch: (song: Song) => void
  onEdit: (draft: Draft) => void
  onCancel: () => void
}

type State = { at: 'ready' } | { at: 'singing' } | { at: 'hearing'; done: number } | { at: 'heard'; written: Written } | { at: 'failed' }

const LONGEST = 180
const TEMPOS = [60, 72, 84, 96, 108, 120, 138, 160]
const ADVICE = {
  silence: 'Quase não ouvi sua voz. Chegue mais perto do microfone e cante um pouco mais forte.',
  short: 'Ouvi poucas notas. Cante pelo menos uma frase inteira da música.',
  mixed: 'Ouvi mais de um som ao mesmo tempo. Desligue a música de fundo e cante sozinho.',
  unsteady: 'A altura mudou o tempo todo, como em uma fala. Cante com “lá, lá, lá”, segurando cada nota.',
}

/** Cantar, assobiar ou tocar qualquer coisa: o app escreve a melodia. O som fica na memória e some ao sair. */
export default function Sing({ mic, about, onWatch, onEdit, onCancel }: Props) {
  useWakeLock()
  const [state, setState] = useState<State>({ at: 'ready' })
  const [metro, setMetro] = useState(false)
  const [bpm, setBpm] = useState(96)
  const [per, setPer] = useState(4)
  const [count, setCount] = useState<number | null>(null)
  const stage = useRef<HTMLElement>(null)
  const clock = useRef<HTMLElement>(null)
  const pulse = useRef<HTMLSpanElement>(null)
  const take = useRef<Take | null>(null)
  const grid = useRef<{ zero: number; beat: number } | null>(null)
  const points = useRef<Point[]>([])
  const cancel = useRef<() => void>(() => {})
  const heard = useRef<Recording | undefined>(undefined)
  useEffect(() => () => {
    take.current?.stop()
    cancel.current()
  }, [])
  const now = useCallback(() => performance.now() / 1000, [])

  const finish = useCallback(() => {
    const recorded = take.current
    if (!recorded) return
    take.current = null
    const samples = recorded.stop()
    const g = grid.current
    const beat: Click | undefined = g ? { beat: g.beat, zero: g.zero - recorded.startedAt, beatsPerBar: per } : undefined
    // A contagem não é música: o que soou antes do primeiro tempo sai da conta.
    if (beat) samples.fill(0, 0, Math.max(0, Math.floor((beat.zero - beat.beat * 0.4) * recorded.rate)))
    setState({ at: 'hearing', done: 0 })
    // Uma cópia fica na memória para conferir as notas: a original vai embora para quem faz a conta.
    heard.current = { samples: samples.slice(), rate: recorded.rate }
    const job = hearIt({ samples, rate: recorded.rate, ...(beat ? { click: beat } : {}) }, (done) => setState({ at: 'hearing', done }))
    cancel.current = job.cancel
    job.result.then((written) => setState({ at: 'heard', written }), () => setState({ at: 'failed' }))
  }, [per])

  const start = async () => {
    try {
      points.current = []
      grid.current = null
      const { context } = mic
      await context.resume()
      take.current = await Take.start(context, mic.input)
      if (metro) {
        const beat = 60 / bpm
        const first = context.currentTime + 0.25
        for (let i = 0; i < per; i++) click(context, first + i * beat, i === 0)
        grid.current = { zero: first + per * beat, beat }
        setCount(per)
      }
      setState({ at: 'singing' })
    } catch {
      setState({ at: 'failed' })
    }
  }

  // Enquanto a pessoa canta: a linha, a força da voz, o relógio e o pulso do metrônomo.
  const singing = state.at === 'singing'
  useEffect(() => {
    if (!singing) return
    const { context } = mic
    const scratch = new Float64Array(Math.ceil(30000 / LOW_HZ) + 2)
    let frame = 0
    let last: number | null = null
    let shown: number | null = -1
    let read = 0
    let smooth: number | null = null
    const loop = () => {
      frame = requestAnimationFrame(loop)
      const recorded = take.current
      if (!recorded) return
      if (recorded.seconds > LONGEST) return finish()
      const factor = Math.max(1, Math.round(recorded.rate / 24000))
      const tail = recorded.tail((reach(recorded.rate / factor) + 40) * factor)
      // A tela anda mais rápido que o microfone: sem som novo, não há ponto novo.
      if (tail && recorded.size !== read) {
        read = recorded.size
        const ready = prepare(tail, recorded.rate)
        const look = lookAt(ready, 30, scratch)
        const loud = look.level > Math.max(0.004, mic.noise * 1.6) && look.clarity > 0.75
        const best = loud ? look.guesses.toSorted((a, b) => (b.p - (last !== null && Math.abs(b.midi - last) > 9 ? 0.4 : 0)) - (a.p - (last !== null && Math.abs(a.midi - last) > 9 ? 0.4 : 0)))[0] : undefined
        last = best ? best.midi : last
        // Alisa o tremor natural da voz só no desenho; as notas saem do som inteiro, depois.
        smooth = !best ? null : smooth === null || Math.abs(best.midi - smooth) > 1.2 ? best.midi : smooth + (best.midi - smooth) * 0.3
        points.current.push({ at: performance.now() / 1000, midi: smooth })
        if (points.current.length > 1200) points.current.splice(0, 600)
        stage.current?.style.setProperty('--level', Math.min(1, look.level * 6).toFixed(2))
      }
      const g = grid.current
      const at = g ? (context.currentTime - g.zero) / g.beat : recorded.seconds
      const seconds = Math.max(0, g ? at * g.beat : at)
      if (clock.current) clock.current.textContent = `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
      if (!g) return
      const left = at < 0 ? Math.ceil(-at) : null
      if (left !== shown) {
        shown = left
        setCount(left)
      }
      if (at >= 0) pulse.current?.style.setProperty('--beat', (1 - (at % 1)).toFixed(2))
      pulse.current?.toggleAttribute('data-first', at >= 0 && Math.floor(at) % per === 0)
    }
    loop()
    return () => cancelAnimationFrame(frame)
  }, [singing, mic, per, finish])

  const again = <button className={state.at === 'heard' && state.written.trust >= 0.5 ? 'quiet' : 'primary'} onClick={() => setState({ at: 'ready' })}><Icon name="mic" />Cantar de novo</button>
  return (
    <main className="play sing" ref={stage}>
      <header className="bar">
        <Back onClick={onCancel} />
        <span className="chip">{about.title || 'Cantar ou assobiar'}</span>
        <span className="grow" />
        {singing && <span className="rec">Ouvindo</span>}
        {singing && <b className="count" ref={clock}>0:00</b>}
      </header>
      {state.at === 'ready' && (
        <div className="sing-ready">
          <h1>Cante, assobie ou toque</h1>
          <p>Uma nota por vez, com “lá, lá, lá” ou de boca fechada. Não precisa acertar o tom. O som não sai deste aparelho.</p>
          <div className="sing-metro">
            <label className="keep"><input type="checkbox" checked={metro} onChange={(e) => setMetro(e.target.checked)} />Seguir um metrônomo</label>
            {metro && (
              <div className="sing-tempo">
                <label className="field"><span>Andamento</span><select value={bpm} onChange={(e) => setBpm(Number(e.target.value))}>{TEMPOS.map((t) => <option key={t} value={t}>{t} por minuto</option>)}</select></label>
                <div className="segmented" role="group" aria-label="Tempos por compasso">{[2, 3, 4].map((n) => <button key={n} aria-pressed={per === n} onClick={() => setPer(n)}>{n} por 4</button>)}</div>
                <p className="hint">Você ouve um compasso de contagem. Depois o som para, para não entrar na gravação, e a luz continua marcando.</p>
              </div>
            )}
          </div>
          <button className="primary" onClick={() => void start()}><Icon name="mic" fill />Começar</button>
        </div>
      )}
      {singing && (
        <>
          <div className="sing-live">
            <LiveLine points={points} now={now} />
            {count !== null && <b className="sing-count" key={count}>{count}</b>}
          </div>
          <div className="sing-foot">
            {metro && <span className="sing-pulse" ref={pulse} aria-hidden="true" />}
            <button className="primary" onClick={finish}><Icon name="check" />Terminei</button>
          </div>
        </>
      )}
      {state.at === 'hearing' && (
        <div className="sing-center" role="status">
          <h1>Escrevendo as notas</h1>
          <span className="sing-progress"><i style={{ scale: `${Math.max(0.02, state.done)} 1` }} /></span>
        </div>
      )}
      {state.at === 'heard' && <HeardStage written={state.written} origin="Cantada por você" about={about} fallback="Minha melodia" advice={ADVICE} again={again} audio={heard.current} onWatch={onWatch} onEdit={onEdit} />}
      {state.at === 'failed' && (
        <div className="sing-center">
          <h1>A gravação parou</h1>
          <p role="alert">O navegador interrompeu o áudio. Tente de novo; se repetir, feche outros apps que usam o microfone.</p>
          <div className="actions">{again}</div>
        </div>
      )}
    </main>
  )
}
