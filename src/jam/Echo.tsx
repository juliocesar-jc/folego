import { Back } from '../components/Back.tsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { kick, latencyOf } from '../audio/context.ts'
import { cue } from '../audio/cues.ts'
import type { Heard } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import { fadeOut, room } from '../audio/room.ts'
import { click, reedNote } from '../audio/synth.ts'
import { Icon } from '../components/Icon.tsx'
import type { Instrument } from '../music/instrument.ts'
import { heardKey, heardPlays } from '../practice/heard.ts'
import { LATENCY } from '../practice/rhythm.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { usePracticeClock } from '../store/store.tsx'
import { climb, GOOD, gradeAnswer, judgeOwn, type Climb } from './answer.ts'
import { Drum } from './Drum.tsx'
import { midiOf, Notebook, type Played } from './events.ts'
import type { Role } from './field.ts'
import { motionless } from './Free.tsx'
import { JamBand } from './loop.ts'
import { Marks } from './Marks.tsx'
import { groundOf, levelName, makePhrase, TOP, type Flavour, type Phrase } from './phrases.ts'
import { Stopped } from './Stopped.tsx'
import { headline, Talk, verdict, type Phase, type Result } from './Talk.tsx'
import { useAway, watchCount } from './watch.ts'
import { exit } from '../audio/volume.ts'

const BAR = 4
/** Depois do último tempo, a última nota ainda está chegando no ouvido do app. */
const TAIL = 0.4
/** Quem entra um pouco antes do compasso ainda está respondendo. */
const EARLY = 0.3
const VOLUME = 0.5
/** Com menos notas que isto, um atraso pode ser da pessoa, e não do aparelho. */
const ENOUGH = 8
/** Um buraco maior que este entre dois quadros engole a pergunta ou a resposta. Em milissegundos. */
const LOST = 1500

interface Round {
  phrase: Phrase
  /** Quantas vezes esta frase já tocou. */
  times: number
  level: number
}

export interface EchoResult {
  phrases: number
  good: number
  /** Boas de primeira. */
  first: number
  level: number
  top: number
  score: number
}

interface Props {
  mic: Microphone
  inst: Instrument
  flavour: Flavour
  own: boolean
  bends: boolean
  phones: boolean
  lag: number
  level: number
  onLevel: (level: number) => void
  onLeave: () => void
  onEnd: (r: EchoResult) => void
}

export function Echo({ mic, inst, flavour, own, bends, phones, lag, level: from, onLevel, onLeave, onEnd }: Props) {
  useWakeLock()
  usePracticeClock(false)
  const ground = useMemo(() => groundOf(inst, flavour, bends), [inst, flavour, bends])
  const [phase, setPhase] = useState<Phase>('conte')
  const [beat, setBeat] = useState(0)
  const [steps, setSteps] = useState<Climb>({ level: from, run: 0 })
  const [round, setRound] = useState<Round>(() => ({ phrase: makePhrase(ground, from, Math.random), times: 0, level: from }))
  const [result, setResult] = useState<Result | null>(null)
  const [reveal, setReveal] = useState(false)
  const [paused, setPaused] = useState(false)
  const away = useAway()
  /** Cada número novo monta a banda e a contagem do zero. */
  const [take, setTake] = useState(0)
  const [failed, setFailed] = useState(false)
  /** Recomeços sozinhos desde a última rodada que chegou ao fim. */
  const tries = useRef(0)
  /** Pediu para ouvir a mesma outra vez. */
  const [again, setAgain] = useState(false)
  const [live, setLive] = useState<Played[]>([])
  const [heard, setHeard] = useState<Heard>({ kind: 'silence' })
  const stage = useRef<HTMLElement>(null)
  const drum = useRef<HTMLDivElement>(null)
  const lanes = useRef<HTMLDivElement>(null)
  /** O que a próxima volta vai tocar. Fora do React: quem manda no tempo é o relógio do áudio. */
  const game = useRef({ round, steps, delays: [] as number[], done: [] as { score: number; good: boolean; times: number }[], top: from })
  const latest = useRef({ phones, lag, own, onLevel })
  latest.current = { phones, lag, own, onLevel }

  useEffect(() => {
    // Escondida, a tela não desenha nem ouve no tempo: a rodada espera e recomeça na volta.
    if (paused || away || failed) return
    const { context } = mic
    const g = game.current
    const jam = new JamBand(context, { beats: BAR * 4, beatsPerBar: BAR, chords: Array.from({ length: 4 }, (_, i) => ({ name: ground.chord, start: i * BAR, beats: BAR })), style: ground.style }, ground.tonic, ground.bpm, { volume: latest.current.phones ? VOLUME : 0 })
    let voice = context.createGain()
    voice.connect(exit(context))
    /** A pergunta sai por um canal só dela, para calar junto quando a rodada recomeça. */
    let asking = context.createGain()
    asking.connect(room(context))
    const still = motionless()
    let frame = 0
    /** Semínima em que a pergunta de agora começa. */
    let head = 0
    let asked = false
    let graded = false
    let book = new Notebook()
    let shown = ''
    let last = ''
    // Voltar da pausa repete a mesma pergunta, sem contar como tentativa nova.
    let current = g.round
    setRound(current)
    /** Hora do último quadro e até onde ele chegou. */
    let frameAt = performance.now()
    let drawn = jam.position
    /** Já pediu para recomeçar: os quadros que ainda vierem antes da limpeza não contam outra vez. */
    let given = false
    const stuck = () => {
      if (given) return
      given = true
      if (tries.current++) return setFailed(true)
      kick(context)
      setTake((n) => n + 1)
    }

    const ask = () => {
      asked = true
      const { phrase } = current
      const long = phrase.bars * BAR
      for (const n of phrase.notes) {
        const bend = n.play.spot?.bend
        reedNote(context, n.play.midi, { when: Math.max(context.currentTime, jam.timeOf(head + n.start)), seconds: n.beats * jam.beat * 0.88, gain: 0.24, to: asking, ...(bend ? { bend } : {}) })
      }
      if (latest.current.phones) return
      // Sem fone: clique só enquanto o microfone está fechado. Na vez da pessoa, quem conta é o pandeiro na tela.
      for (let b = 0; b < long; b++) click(context, Math.max(context.currentTime, jam.timeOf(head + b)), b % BAR === 0, voice)
      mic.mute((jam.timeOf(head + long) - context.currentTime + latencyOf(context)) * 1000 - 40)
    }

    const grade = () => {
      graded = true
      tries.current = 0
      book.close()
      const { phrase } = current
      const { own } = latest.current
      const played = book.notes
      const wanted = phrase.notes.map((n) => ({ midi: n.play.midi, from: n.start * jam.beat, to: (n.start + n.beats) * jam.beat }))
      let result: Result
      if (own) {
        const steps = [...new Set(ground.pool.map((p) => (p.midi - ground.tonic + 120) % 12))]
        const mine = judgeOwn(played, ground.tonic, steps, ground.rests)
        result = { played, graded: null, own: mine, good: mine.good }
      } else {
        const answer = gradeAnswer(wanted, played, jam.beat, g.steps.level >= 3)
        // Um atraso que se repete é do aparelho. Descontado aqui, a janela de escuta fica no lugar certo nas próximas.
        if (answer.score >= GOOD) g.delays.push(...answer.verdicts.flatMap((v) => (v === 'ok' ? [answer.offset] : [])))
        result = { played, graded: answer, own: null, good: answer.score >= GOOD }
      }
      const times = current.times + 1
      g.done.push({ score: result.graded?.score ?? (result.good ? 100 : 50), good: result.good, times })
      const next = climb(g.steps, result.good, TOP)
      if (next.level !== g.steps.level) latest.current.onLevel(next.level)
      const rose = next.level > g.steps.level
      g.top = Math.max(g.top, next.level)
      g.steps = next
      setSteps(next)
      setResult(result)
      if (result.good) void cue(rose ? 'estrela' : 'certo')
      // Fraca, a mesma frase volta: ouvir de novo ensina mais do que uma frase nova.
      const stay = !result.good && times < 3 && next.level === current.level
      g.round = stay ? { ...current, times } : { phrase: makePhrase(ground, next.level, Math.random, current.phrase.key), times: 0, level: next.level }
    }

    const stopListening = mic.listen(inst, (r) => {
      stage.current?.style.setProperty('--level', r.level.toFixed(2))
      const key = heardKey(r.heard)
      if (key !== last) {
        last = key
        setHeard(r.heard)
      }
      const long = current.phrase.bars * BAR
      const slow = g.delays.length >= ENOUGH ? Math.max(0, g.delays.toSorted((a, b) => a - b)[g.delays.length >> 1]!) : 0
      const t = (jam.position - head - long) * jam.beat - LATENCY - latest.current.lag
      // Depois de um travamento, quem decide é o quadro: a resposta que ninguém pôde dar não vira "Silêncio".
      if (graded || t < -EARLY || performance.now() - frameAt > LOST) return
      if (t < long * jam.beat + slow) {
        const before = book.notes.length
        book.push(t, midiOf(r.heard), r.attack)
        if (book.notes.length !== before) setLive([...book.notes])
      }
      if (t > long * jam.beat + TAIL - LATENCY + slow) grade()
    })

    const tick = () => {
      frame = requestAnimationFrame(tick)
      const long = current.phrase.bars * BAR
      let at = jam.position - head
      const now = performance.now()
      const gap = now - frameAt
      frameAt = now
      drawn = jam.position
      // A cabeça passou sem a pergunta, ou a tela travou no meio: conta outra vez, no próximo compasso.
      if (!graded && ((!asked && at > 0) || (gap > LOST && at > -1))) {
        head = Math.ceil((jam.position + 1) / BAR) * BAR
        at = jam.position - head
        asked = false
        book = new Notebook()
        fadeOut(context, asking)
        asking = context.createGain()
        asking.connect(room(context))
        fadeOut(context, voice)
        voice = context.createGain()
        voice.connect(exit(context))
        mic.mute(0)
        setLive([])
      }
      // Bem depois da vez da pessoa e sem nota nenhuma: a escuta morreu pelo caminho.
      if (!graded && at > long * 2 + BAR + 2) return stuck()
      if (at >= long * 2 + BAR && graded) {
        head += long * 2 + BAR
        current = g.round
        asked = graded = false
        book = new Notebook()
        at = jam.position - head
        setRound(current)
        setResult(null)
        setLive([])
        setAgain(false)
      }
      // A pergunta é marcada um pouco antes, para nascer exatamente na cabeça.
      if (!asked && at > -1) ask()
      const phase: Phase = at < 0 ? 'conte' : at < long ? 'ouça' : at < long * 2 || !graded ? 'toque' : 'veja'
      const beat = at < 0 ? Math.floor(at + BAR) : Math.floor(at % long)
      const key = `${phase}${beat}`
      if (key !== shown) {
        shown = key
        setPhase(phase)
        setBeat(Math.max(0, beat))
      }
      lanes.current?.style.setProperty('--p', at < 0 ? '0' : Math.min(1, phase === 'toque' ? at / long - 1 : at / long).toFixed(4))
      drum.current?.style.setProperty('--turn', at < 0 ? '0' : ((at % long) / long).toFixed(4))
      const hit = at - Math.floor(at)
      if (!still) drum.current?.style.setProperty('--hit', phase === 'veja' ? '0' : (0.5 * Math.exp(-hit * 6)).toFixed(3))
    }
    tick()
    const unwatch = watchCount({ at: () => drawn, counting: () => drawn < head, longest: 2 * BAR * jam.beat * 1000 + 3000, onStuck: stuck })
    return () => {
      unwatch()
      cancelAnimationFrame(frame)
      stopListening()
      jam.stop()
      voice.gain.value = 0
      voice.disconnect()
      fadeOut(context, asking)
      mic.mute(0)
      // A frase volta do começo depois da pausa.
      if (!graded) g.round = current
      setResult(null)
    }
  }, [mic, inst, ground, paused, away, take, failed])

  const retry = () => {
    tries.current = 0
    kick(mic.context)
    setFailed(false)
  }

  const ease = useCallback(() => {
    const g = game.current
    const level = Math.max(1, g.steps.level - 1)
    g.steps = { level, run: 0 }
    g.round = { phrase: makePhrase(ground, level, Math.random), times: 0, level }
    setSteps(g.steps)
    latest.current.onLevel(level)
  }, [ground])
  const end = () => {
    const { done, steps, top } = game.current
    onEnd({ phrases: done.length, good: done.filter((d) => d.good).length, first: done.filter((d) => d.good && d.times === 1).length, level: steps.level, top, score: Math.round(done.reduce((n, d) => n + d.score, 0) / Math.max(1, done.length)) })
  }

  const { phrase } = round
  const long = phrase.bars * BAR
  const open = reveal || (phase === 'veja' && !!result)
  const now = phase === 'ouça' ? phrase.notes.findLastIndex((n) => n.start <= beat + 0.01) : -1
  const role = useCallback((midi: number): Role => (open && phrase.notes.some((n) => n.play.midi === midi) ? 'chord' : ground.pool.some((p) => p.midi === midi) ? 'scale' : null), [open, phrase, ground])
  const lit = useMemo(() => (reveal && phase === 'ouça' && now >= 0 ? [phrase.notes[now]!.play] : phase === 'ouça' && !phones ? [] : heardPlays(inst, heard)), [reveal, phase, now, phrase, phones, inst, heard])
  const say = result && phase === 'veja' ? verdict(result, phrase, own) : phase === 'toque' && own ? 'Qualquer resposta que caiba na escala.' : ''
  const [big, small] = phase === 'conte' ? [String(BAR - beat), 'prepare-se'] : phase === 'ouça' ? ['Ouça', round.times ? 'a mesma, outra vez' : null] : phase === 'toque' ? ['Toque', own ? 'do seu jeito' : null] : headline(result, phrase)
  return (
    <main className="play jam-room echo" data-phase={failed ? 'parou' : phase} ref={stage}>
      <header className="bar">
        <Back onClick={onLeave} />
        <h1 className="chip">Nível {steps.level}<span className="chip-more"> {levelName(steps.level, ground)}</span></h1>
        <span className="grow" />
        <div className="echo-help">
          <button className="quiet" aria-pressed={reveal} onClick={() => setReveal(!reveal)}><Icon name="eye" />{reveal ? 'Esconder notas' : 'Mostrar notas'}</button>
          <button className="quiet" disabled={steps.level === 1} onClick={ease}>Mais fácil</button>
        </div>
        <button className="quiet" disabled={failed} onClick={() => setPaused(!paused)}><Icon name={paused ? 'play' : 'pause'} fill />{paused ? 'Continuar' : 'Pausar'}</button>
        <button className="quiet" onClick={end}>Terminar</button>
      </header>
      <div className="jam-stage">
        <Drum surface={drum} marks={Array.from({ length: long }, (_, i) => String((i % BAR) + 1))} at={failed || paused || phase === 'veja' ? null : beat}
          big={failed ? 'Parou' : paused ? 'Pausa' : big} small={failed || paused ? null : small} {...(phase === 'toque' ? { tone: 'mine' as const } : phase === 'veja' && result?.good ? { tone: 'good' as const } : {})} />
        <div className="jam-side">
          <Talk ref={lanes} phrase={phrase} ground={ground} open={open} phase={phase} beat={beat} result={phase === 'veja' ? result : null} live={live} spb={60 / ground.bpm} inst={inst} own={own} />
          {failed ? <Stopped onRetry={retry} /> : <p className="talk-say"><span role="status">{say}</span>
            {phase === 'veja' && !own && <button className="link" onClick={() => { game.current.round = { ...round, times: Math.max(1, round.times) }; setAgain(true) }}>{again ? 'Já vai tocar' : 'Ouvir de novo'}</button>}</p>}
          <Marks inst={inst} plays={ground.pool} role={role} lit={lit} home={ground.pool[ground.home]!.midi} say={open ? `A frase é ${phrase.notes.map((n) => n.play.label).join(', ')}.` : 'Ache as notas de ouvido.'} />
        </div>
      </div>
    </main>
  )
}
