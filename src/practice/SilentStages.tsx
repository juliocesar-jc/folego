import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Conductor } from '../audio/conductor.ts'
import { getAudio } from '../audio/context.ts'
import { cue } from '../audio/cues.ts'
import { playNotes } from '../audio/synth.ts'
import { InstrumentView } from '../components/InstrumentView.tsx'
import { TabStrip } from '../components/TabStrip.tsx'
import type { Arrangement } from '../music/arrange.ts'
import { buildHarp, tab, type HarpNote } from '../music/harmonica.ts'
import { playOf, type Instrument } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'
import { barsOf } from '../music/song.ts'
import { hardestBars, judgeTaps, rhythmScore, type Detail, type Verdict } from './rhythm.ts'
import type { Outcome } from './task.ts'

interface Base {
  header: ReactNode
  onDone: (o: Outcome) => void
}

const IN = 4
const OUT = 6

/** Respiração guiada: entra em 4 segundos, sai em 6. */
export function BreathStage({ seconds, header, onDone }: Base & { seconds: number }) {
  const [t, setT] = useState(0)
  const total = Math.max(1, Math.round(seconds / (IN + OUT))) * (IN + OUT)
  useEffect(() => {
    const start = performance.now()
    const id = setInterval(() => setT((performance.now() - start) / 1000), 200)
    return () => clearInterval(id)
  }, [])
  const finish = useRef(onDone)
  finish.current = onDone
  const over = t >= total
  useEffect(() => {
    if (over) finish.current({ score: 100, misses: [] })
  }, [over])
  const inCycle = t % (IN + OUT)
  const inhale = inCycle < IN
  const left = Math.ceil(inhale ? IN - inCycle : IN + OUT - inCycle)
  return (
    <main className="play quietstage">
      <header className="bar">
        {header}
        <span className="grow" />
        <button className="quiet" onClick={() => onDone({ score: 100, misses: [] })}>Já aqueci</button>
      </header>
      <section className="breathing">
        <div className={`lung ${inhale ? 'in' : 'out'}`} aria-hidden="true"><i /><b>{left}</b></div>
        <div>
          <h1 role="status">{inhale ? 'Puxe o ar' : 'Solte devagar'}</h1>
          <p>{inhale ? 'A barriga cresce e os ombros ficam parados.' : 'Como quem embaça um vidro, sem pressa.'}</p>
          <p className="hint">Se sentir tontura, pare e respire normalmente.</p>
        </div>
      </section>
    </main>
  )
}

const shuffle = <T,>(list: T[]): T[] => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

const QUESTIONS = 10

export function ReadStage({ inst, ...base }: Base & { inst: Instrument }) {
  return inst.id === 'gaita' ? <ReadTab {...base} /> : <ReadPicture {...base} inst={inst} />
}

/** Mostra a digitação ou a tecla e pede o nome da nota. */
function ReadPicture({ inst, header, onDone }: Base & { inst: Instrument }) {
  const [asks] = useState(() => {
    const [from, count] = inst.id === 'flauta' ? [72, 15] : [60, 13]
    const pool = Array.from({ length: count }, (_, i) => from + i).filter((m) => ![1, 3, 6, 8, 10].includes(m % 12))
    return [...shuffle(pool), ...shuffle(pool)].slice(0, QUESTIONS).map((midi) => {
      const others = shuffle([...new Set(pool.map((m) => m % 12))].filter((m) => m !== midi % 12)).slice(0, 3)
      return { play: playOf(inst, midi)!, options: shuffle([midi % 12, ...others]).map((m) => noteName(m).name) }
    })
  })
  const [index, setIndex] = useState(0)
  const [missed, setMissed] = useState<number[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const { play, options } = asks[index]!
  const right = picked === play.label
  const finish = useRef(onDone)
  finish.current = onDone
  useEffect(() => {
    if (!right) return
    const id = setTimeout(() => {
      if (index + 1 < asks.length) {
        setIndex(index + 1)
        setPicked(null)
      } else finish.current({ score: Math.round((100 * (asks.length - missed.length)) / asks.length), misses: [] })
    }, 700)
    return () => clearTimeout(id)
  }, [right, index, asks, missed])
  const pick = (name: string) => {
    if (right) return
    setPicked(name)
    if (name !== play.label && !missed.includes(index)) setMissed([...missed, index])
  }
  return (
    <main className="play quietstage">
      <header className="bar">{header}<span className="grow" /><span className="count">{index + 1} de {asks.length}</span></header>
      <section className="reading picture">
        <p role="status">{right ? `Isso! ${play.label} (${play.sub}).` : picked ? 'Não é essa. Olhe de novo e tente outra.' : 'Que nota é esta?'}</p>
        {/* O nome só aparece depois da resposta. */}
        <div className={`harp-holder ${right ? '' : 'nameless'}`}><InstrumentView inst={inst} lit={[play]} /></div>
        <div className="names" role="group" aria-label="Nomes das notas">
          {options.map((o) => <button key={o} className={o === picked ? (right ? 'right' : 'nope') : ''} onClick={() => pick(o)}>{o}</button>)}
        </div>
      </section>
    </main>
  )
}

/** Mostra a tablatura e pede o furo e o sentido do ar. */
function ReadTab({ header, onDone }: Base) {
  const holes = [4, 5, 6, 7]
  const [asks] = useState(() => {
    const pool = buildHarp('C').notes.filter((n) => holes.includes(n.hole))
    return [...shuffle(pool), ...shuffle(pool)].slice(0, QUESTIONS)
  })
  const [index, setIndex] = useState(0)
  const [wrong, setWrong] = useState<string[]>([])
  const [picked, setPicked] = useState<Pick<HarpNote, 'hole' | 'dir'> | null>(null)
  const ask = asks[index]!
  const right = picked && picked.hole === ask.hole && picked.dir === ask.dir
  const finish = useRef(onDone)
  finish.current = onDone

  useEffect(() => {
    if (!right) return
    const id = setTimeout(() => {
      if (index + 1 < asks.length) {
        setIndex(index + 1)
        setPicked(null)
      } else finish.current({ score: Math.round((100 * (asks.length - wrong.length)) / asks.length), misses: [] })
    }, 750)
    return () => clearTimeout(id)
  }, [right, index, asks, wrong])

  const pick = (hole: number, dir: HarpNote['dir']) => {
    if (right) return
    setPicked({ hole, dir })
    if ((hole !== ask.hole || dir !== ask.dir) && !wrong.includes(String(index))) setWrong([...wrong, String(index)])
  }
  const { name, letter } = noteName(ask.midi)
  return (
    <main className="play quietstage">
      <header className="bar">{header}<span className="grow" /><span className="count">{index + 1} de {asks.length}</span></header>
      <section className="reading">
        <div className="ask">
          <p className="ask-tab" key={index}>{tab(ask).replace('-', '−')}</p>
          <p role="status">
            {right
              ? `Isso! É a nota ${name} (${letter}).`
              : picked
                ? ask.dir === 'draw' ? 'O sinal de menos pede para aspirar.' : 'Sem sinal na frente, é para soprar.'
                : 'Onde fica esta nota?'}
          </p>
        </div>
        <div className="grid" role="group" aria-label="Furos 4 a 7">
          {(['blow', 'draw'] as const).map((dir) => (
            <div key={dir} className={`grid-row ${dir}`}>
              <span>{dir === 'blow' ? 'Soprar' : 'Aspirar'}</span>
              {holes.map((hole) => {
                const mine = picked?.hole === hole && picked.dir === dir
                return (
                  <button
                    key={hole}
                    className={mine ? (right ? 'right' : 'nope') : ''}
                    aria-label={`${dir === 'blow' ? 'Soprar' : 'Aspirar'} no furo ${hole}`}
                    onClick={() => pick(hole, dir)}
                  >
                    {hole}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}

const TAP_OK = 0.13
const TAP_NEAR = 0.24

const sideOf = (offset: number): Detail => (offset < 0 ? 'early' : 'late')

/** Bater o ritmo da melodia na tela ou na barra de espaço. */
export function TapStage({ song, bpm, pulse: unit = 1, header, onDone }: Base & { song: Arrangement; bpm: number; pulse?: number }) {
  const [verdicts, setVerdicts] = useState<(Verdict | null)[]>(() => song.notes.map(() => null))
  const [details, setDetails] = useState<(Detail | null)[]>([])
  const [index, setIndex] = useState(0)
  const [count, setCount] = useState<number | null>(song.beatsPerBar / unit)
  const [pulse, setPulse] = useState(0)
  const track = useRef<HTMLOListElement>(null)
  const tap = useRef<() => void>(() => {})
  const finish = useRef(onDone)
  finish.current = onDone

  useEffect(() => {
    let frame = 0
    let live = true
    let conductor: Conductor | null = null
    const beat = 60 / bpm
    const starts = song.notes.map((n) => n.start * beat)
    const marks: (Verdict | null)[] = starts.map(() => null)
    const ways: (Detail | null)[] = starts.map(() => null)
    const offsets: (number | null)[] = starts.map(() => null)
    void getAudio().then((context) => {
      if (!live) return
      const clock = new Conductor(context, { ...song, pulse: unit }, bpm, 'metronome')
      conductor = clock
      tap.current = () => {
        const now = clock.position
        let best = -1
        starts.forEach((s, i) => {
          if (!marks[i] && Math.abs(now - s) < TAP_NEAR && (best < 0 || Math.abs(now - s) < Math.abs(now - starts[best]!))) best = i
        })
        if (best < 0) return
        offsets[best] = now - starts[best]!
        marks[best] = Math.abs(offsets[best]!) <= TAP_OK ? 'ok' : 'off'
        ways[best] = marks[best] === 'off' ? sideOf(offsets[best]!) : null
        setDetails([...ways])
        setVerdicts([...marks])
      }
      const loop = () => {
        const now = clock.position
        track.current?.style.setProperty('--at', (now / beat).toFixed(3))
        setCount(now < 0 ? Math.ceil(-now / (beat * unit)) : null)
        const late = starts.findIndex((s, i) => !marks[i] && now > s + TAP_NEAR)
        if (late >= 0) {
          marks[late] = 'missed'
          setVerdicts([...marks])
        }
        const next = starts.findIndex((s) => now < s + 0.05)
        setIndex(next < 0 ? starts.length : next)
        if (now > clock.length) {
          clock.stop()
          const result = judgeTaps(offsets, TAP_OK)
          const sides = (d: Detail) => result.filter((v, i) => v === 'off' && sideOf(offsets[i]!) === d).length
          return finish.current({
            score: rhythmScore(result, true), misses: [], off: result.filter((v) => v === 'off').length,
            early: sides('early'), late: sides('late'),
            hard: hardestBars(song.notes.map((n) => n.start), result, song.beatsPerBar, barsOf(song)),
          })
        }
        frame = requestAnimationFrame(loop)
      }
      loop()
    })
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      e.preventDefault()
      setPulse((p) => p + 1)
      tap.current()
    }
    addEventListener('keydown', key)
    return () => {
      live = false
      cancelAnimationFrame(frame)
      conductor?.stop()
      removeEventListener('keydown', key)
    }
  }, [song, bpm, unit])

  return (
    <main className="play rhythm">
      <header className="bar">{header}<span className="grow" /><span className="count">{Math.round(bpm / unit)} bpm</span></header>
      <TabStrip notes={song.notes} index={index} verdicts={verdicts} details={details} beatsPerBar={song.beatsPerBar} bars={barsOf(song)} track={track} />
      <button
        className="pad"
        onPointerDown={() => {
          setPulse((p) => p + 1)
          tap.current()
        }}
      >
        <span key={pulse} className={pulse ? 'hit' : ''}>{count ?? 'Bata aqui'}</span>
        <small>{count !== null ? 'Prepare-se' : 'Uma batida quando cada nota chegar na linha'}</small>
      </button>
    </main>
  )
}

const PAIRS = 8

/** Duas notas da escala: a segunda subiu ou desceu? */
export function EarStage({ header, onDone }: Base) {
  const [pairs] = useState(() => {
    const scale = [72, 74, 76, 77, 79, 81, 83, 84]
    return Array.from({ length: PAIRS }, (_, i) => {
      // Começa com saltos grandes e vai aproximando.
      const gap = i < 3 ? 4 : i < 6 ? 2 : 1
      const low = Math.floor(Math.random() * (scale.length - gap))
      const up = Math.random() < 0.5
      const [a, b] = [scale[low]!, scale[low + gap]!]
      return { first: up ? a : b, second: up ? b : a, up }
    })
  })
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState<boolean | null>(null)
  const [hits, setHits] = useState(0)
  const pair = pairs[index]!
  const finish = useRef(onDone)
  finish.current = onDone

  const play = useMemo(() => () => {
    let stop = () => {}
    let live = true
    void getAudio().then((c) => {
      if (live) stop = playNotes(c, [{ midi: pair.first, from: 0, seconds: 0.7 }, { midi: pair.second, from: 0.85, seconds: 0.9 }]).stop
    })
    return () => {
      live = false
      stop()
    }
  }, [pair])
  useEffect(play, [play])

  useEffect(() => {
    if (answer === null) return
    const id = setTimeout(() => {
      if (index + 1 < pairs.length) {
        setIndex(index + 1)
        setAnswer(null)
      } else finish.current({ score: Math.round((100 * hits) / pairs.length), misses: [] })
    }, 1300)
    return () => clearTimeout(id)
  }, [answer, index, pairs, hits])

  const choose = (up: boolean) => {
    if (answer !== null) return
    setAnswer(up)
    void cue(up === pair.up ? 'certo' : 'quase')
    if (up === pair.up) setHits(hits + 1)
  }
  const say = answer === null ? 'A segunda nota foi mais aguda ou mais grave?'
    : answer === pair.up ? 'Isso!' : `Desta vez foi mais ${pair.up ? 'aguda' : 'grave'}.`
  return (
    <main className="play quietstage">
      <header className="bar">{header}<span className="grow" /><span className="count">{index + 1} de {pairs.length}</span></header>
      <section className="ear">
        <h1 role="status">{say}</h1>
        <div className="ear-options">
          <button className="option" disabled={answer !== null} onClick={() => choose(true)}><strong>Mais aguda</strong><span>Subiu, como indo para a direita</span></button>
          <button className="option" disabled={answer !== null} onClick={() => choose(false)}><strong>Mais grave</strong><span>Desceu, como indo para a esquerda</span></button>
        </div>
        <button className="quiet" onClick={() => play()}>Ouvir de novo</button>
      </section>
    </main>
  )
}
