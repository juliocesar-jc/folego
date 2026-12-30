import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cue } from '../audio/cues.ts'
import type { Microphone } from '../audio/microphone.ts'
import { barsName, hardestPart } from '../coach/bars.ts'
import { PASS, playerLevel, songReport, starsFor } from '../coach/progress.ts'
import { fitOf } from '../coach/reach.ts'
import { Prop } from '../components/Prop.tsx'
import { Stars } from '../components/Icon.tsx'
import { SongMap } from '../components/SongMap.tsx'
import { CountUp, Party } from '../components/Party.tsx'
import { tipIn } from '../content/barroca.ts'
import { drillById, jamById } from '../content/lessons.ts'
import { songById } from '../content/songs.ts'
import type { Arrangement } from '../music/arrange.ts'
import { joined } from '../music/duet.ts'
import { playsOf } from '../music/plays.ts'
import { barsOf, sliceBars, type Level } from '../music/song.ts'
import { db } from '../store/db.ts'
import { useStore } from '../store/store.tsx'
import { Choices, type Choice } from './Choices.tsx'
import { FollowStage } from './FollowStage.tsx'
import { JamStage } from './JamStage.tsx'
import { MicGate } from './mic.tsx'
import { RhythmStage } from './RhythmStage.tsx'
import { BreathStage, EarStage, ReadStage, TapStage } from './SilentStages.tsx'
import { StaffStage } from './StaffStage.tsx'
import { timingSay } from './advice.ts'
import { tightFor } from './rhythm.ts'
import { bestTempo, dueTempo, nextTempo, pacedOf, temposOf } from './tempo.ts'
import { faster, percent } from './speeds.ts'
import { attemptOf, MODE_NAME, needsMic, taskTitle, ungraded, type Outcome, type Task } from './task.ts'

const SLOW = 0.6
const STUCK_BELOW = 60

export interface ExerciseProps {
  task: Task
  header: ReactNode
  lesson?: string
  /** Texto do botão de seguir. */
  nextLabel: string
  onNext: (last: Outcome) => void
  /** Para onde seguir quando der certo, e o que há lá. */
  onward?: { label: string; say: string; go: () => void } | null
  /** Num treino, quem está sem microfone segue para o bloco seguinte em vez de ficar parado na porta. */
  onSkip?: () => void
  /** Ainda sobra tempo neste bloco: repetir é a sugestão. */
  timeLeft?: () => number
  /** Repetições pedidas em um treino montado pela pessoa. */
  reps?: number
}

/** Uma tarefa do começo ao fim: tocar, ver o resultado e escolher o que vem depois. */
export function Exercise(props: ExerciseProps) {
  /** Tocar livre também dá certo sem microfone, para quem não tem ou não quer ligar. */
  const [alone, setAlone] = useState(false)
  if (props.task.kind === 'jam') return alone ? <Run {...props} mic={null} /> : <MicGate instead={{ label: 'Tocar sem microfone', go: () => setAlone(true) }}>{(mic) => <Run {...props} mic={mic} />}</MicGate>
  return needsMic(props.task) ? <MicGate {...(props.onSkip ? { instead: { label: 'Pular este bloco', go: props.onSkip } } : {})}>{(mic) => <Run {...props} mic={mic} />}</MicGate> : <Run {...props} mic={null} />
}

function Run({ task: first, header, lesson, nextLabel, onNext, onward, timeLeft, reps, mic }: ExerciseProps & { mic: Microphone | null }) {
  const { settings, set, attempts, addAttempt, instrument: inst } = useStore()
  const [task, setTask] = useState(() => {
    // Exercício de ritmo sem relógio não existe: entra no degrau em que a pessoa está.
    const tempo = first.kind === 'drill' && !first.tempo && drillById(first.ref).rhythm ? dueTempo(first.ref, attempts, inst) : null
    return tempo && first.kind === 'drill' ? { ...first, tempo } : first
  })
  const [round, setRound] = useState(0)
  const [ease, setEase] = useState(0)
  const [low, setLow] = useState(0)
  const [result, setResult] = useState<(Outcome & { best: number | null }) | null>(null)

  const song = useMemo<{ part: Arrangement; bpm: number; pulse?: number; level: Level } | null>(() => {
    if (task.kind !== 'tap' && task.kind !== 'song') return null
    const { bpm, pulse } = songById(task.ref)
    const { arrangement: alone, level } = fitOf(songById(task.ref), inst)
    const arrangement = task.kind === 'song' && task.together ? joined(songById(task.ref), inst, alone, task.together) : alone
    const bars = task.kind === 'tap' ? [0, 8] as [number, number] : task.bars
    return { part: bars ? sliceBars(arrangement, ...bars) : arrangement, bpm, pulse, level }
  }, [task, inst])

  /** O exercício no tempo, quando dá para conferir. */
  const paced = useMemo(() => (task.kind === 'drill' ? pacedOf(drillById(task.ref), inst) : null), [task, inst])

  const finish = useCallback((o: Outcome) => {
    const best = task.kind === 'song' ? songReport(task.ref, attempts, inst.id).record : null
    // Zero em tudo quer dizer que ninguém tocou: não vira histórico.
    if (o.score > 0) addAttempt(attemptOf(task.kind === 'drill' && !paced ? { kind: 'drill', ref: task.ref } : task, o, ease, inst.id, lesson))
    if (o.recording && task.kind === 'song') {
      void db.recordings.add({ id: crypto.randomUUID(), at: Date.now(), song: task.ref, score: o.score, audio: o.recording, ...(o.lead ? { lead: o.lead } : {}) })
    }
    setLow((n) => (o.score < STUCK_BELOW ? n + 1 : 0))
    setResult({ ...o, best })
  }, [task, paced, ease, lesson, attempts, addAttempt, inst])

  if (result) {
    // O palco conta os compassos do começo do trecho; a música, do começo dela.
    const shift = (task.kind === 'song' && task.bars?.[0]) || 0
    const hard: [number, number] | null = result.hard ? [result.hard[0] + shift, result.hard[1] + shift] : result.bars ? hardestPart(result.bars.marks) : null
    const again = () => {
      setResult(null)
      setRound(round + 1)
    }
    const easier = () => {
      setLow(0)
      setEase(Math.min(2, ease + 1))
      // Na música, facilitar é tocar só o trecho que mais errou.
      if (task.kind === 'song') setTask({ ...task, bars: hard ?? task.bars ?? [0, 4] })
      again()
    }
    /** Só o trecho difícil, sem facilitar mais nada: é estudo, não desistência. */
    const only: Choice | null = task.kind === 'song' && !task.bars && hard && result.score < PASS && !reps
      ? { label: `Só ${hard[1] - hard[0] === 1 ? 'o' : 'os'} ${barsName(hard)}`, act: () => change({ ...task, bars: hard, record: false }) } : null
    const good = result.score >= PASS
    const change = (t: Task) => {
      setTask(t)
      setEase(0)
      setLow(0)
      again()
    }
    const stairs = task.kind === 'drill' ? temposOf(drillById(task.ref)) : []
    const up = task.kind === 'drill' && paced ? nextTempo(task.tempo ?? bestTempo(task.ref, attempts, inst.id), stairs) : null
    const paceUp: Choice | null = task.kind === 'drill' && up && up !== task.tempo && good && !ease && !reps && result.score > 0
      ? { label: task.tempo ? `Subir para ${up} bpm` : `Com metrônomo, a ${up}`, act: () => change({ ...task, tempo: up }) } : null
    const next: Choice = { label: nextLabel, act: () => onNext(result) }
    const repeat: Choice = { label: 'Repetir', act: again }
    const enough = reps ? round + 1 < reps : (timeLeft?.() ?? 0) > 40
    let options: Choice[]
    if (result.short) {
      options = [{ label: 'Tocar de novo', act: again }, { label: timeLeft ? nextLabel : 'Sair sem concluir', act: () => onNext(result) }]
      // O microfone pode falhar: a palavra da pessoa vale mais.
      if (result.short === 'quiet') options.splice(1, 0, { label: 'Eu toquei, pode valer', act: () => {
        const mine = { score: 100, misses: [] }
        addAttempt(attemptOf(task, mine, ease, inst.id, lesson))
        onNext(mine)
      } })
    } else if (ungraded(task)) options = [next]
    else if (reps && enough) options = [repeat, next]
    else if (low >= 2 && mic) options = [repeat, { label: 'Facilitar', act: easier }, { label: 'Pular por hoje', act: () => onNext(result) }]
    else if (task.kind === 'song' && (ease > 0 || task.bars) && result.score >= 80) {
      options = [{ label: 'Tocar inteira', act: () => change({ kind: 'song', ref: task.ref, mode: task.mode, ...(task.together ? { together: task.together } : {}), ...(task.speed ? { speed: task.speed } : {}) }) }, next, repeat]
    } else if (task.kind === 'song' && task.mode !== 'play' && !task.bars && !reps && result.score >= 80) {
      const mode = task.mode === 'learn' ? 'slow' : 'play'
      // Quem escolheu a velocidade sobe um degrau por vez; o modo seguinte volta a usar a dele.
      const step = task.mode === 'slow' && task.speed ? faster(task.speed) : null
      const { speed: _, ...rest } = task
      const up: Choice = step && step < 1 ? { label: `Subir para ${percent(step)}`, act: () => change({ ...task, speed: step }) }
        : { label: `Ir para ${MODE_NAME[mode].toLowerCase()}`, act: () => change({ ...rest, mode }) }
      options = timeLeft && !enough ? [next, up, repeat] : only ? [only, up, next] : [up, next, repeat]
    } else if (ease > 0 && good) options = [{ label: 'Voltar ao normal', act: () => change(task.kind === 'drill' ? task : first) }, next]
    else if (paceUp) options = timeLeft && enough && playerLevel(attempts, inst.id) >= 2 ? [paceUp, next, repeat] : [next, paceUp, repeat]
    else options = good || (timeLeft && !enough) ? [next, repeat] : only ? [only, repeat, next] : [repeat, next]
    // Deu certo: a próxima lição vem antes de tudo. São quatro botões no máximo, um por furo.
    const goes = onward && !result.short && (ungraded(task) || (good && !ease)) ? onward : null
    if (goes) options = [{ label: goes.label, act: goes.go }, ...options].slice(0, 4)
    return <Result key={round} ahead={goes?.say} task={task} result={result} stuck={low >= 2} header={header} options={options} mic={mic} song={task.kind === 'song' && result.bars ? { part: song!.part, marks: result.bars.marks } : null}
      auto={mic && result.score > 0 && !goes ? 15 : undefined} partial={ease > 0 || (task.kind === 'song' && task.bars !== undefined)} />
  }

  const shared = { header, onDone: finish }
  switch (task.kind) {
    case 'breath': return <BreathStage key={round} {...shared} seconds={task.seconds} />
    case 'read': return task.notes ? <StaffStage key={round} {...shared} inst={inst} notes={task.notes} /> : <ReadStage key={round} {...shared} inst={inst} />
    case 'ear': return <EarStage key={round} {...shared} />
    case 'jam': return <JamStage key={round} {...shared} mic={mic} phones={settings.headphones} inst={inst} jam={jamById(task.ref)} seconds={task.seconds} />
    case 'tap': return <TapStage key={round} {...shared} song={song!.part} pulse={song!.pulse} bpm={Math.round(song!.bpm * SLOW)} />
    case 'drill': {
      const drill = drillById(task.ref)
      if (task.tempo && paced) {
        const tempo = task.tempo * (ease ? 0.8 : 1)
        const bpm = Math.round(tempo * (paced.pulse ?? 1))
        const least = Math.min(...paced.notes.map((n) => n.beats)) * (60 / bpm)
        return <RhythmStage key={round} {...shared} mic={mic!} inst={inst} song={paced} bpm={bpm} pulse={paced.pulse} rests={drill.rhythm !== undefined} cue={drill.tip}
          // Quem pediu o metrônomo quer saber do tempo, em qualquer nível. Entre notas rápidas, a folga encolhe junto.
          window={tightFor(Math.min(60 / tempo, least * 2))}
          level={Math.max(2, playerLevel(attempts, inst.id)) as Level} backing="metronome" lag={settings.lag} onLag={(lag) => set({ lag })} record={false} />
      }
      return <Drill key={round} {...shared} mic={mic!} inst={inst} drill={drill} ease={ease} />
    }
    case 'song':
      if (task.mode === 'learn') return <Learn key={round} {...shared} mic={mic!} inst={inst} song={song!.part} bpm={song!.bpm} keep={[inst.id, inst.id === 'gaita' ? '' : inst.id === 'escaleta' ? inst.keys : inst.system, task.ref, task.bars?.join('-') ?? '', task.together?.part ?? ''].join('/')} />
      return (
        <RhythmStage key={round} {...shared} mic={mic!} inst={inst} song={song!.part} pulse={song!.pulse}
          bpm={Math.round(song!.bpm * (task.speed ?? (task.mode === 'slow' ? SLOW : 1)) * (ease ? 0.8 : 1))}
          level={Math.max(song!.level, playerLevel(attempts, inst.id)) as Level}
          // Sem fone, o acompanhamento entraria no microfone como se fosse o instrumento.
          backing={task.mode === 'play' && settings.headphones ? 'band' : 'metronome'}
          lag={settings.lag} onLag={(lag) => set({ lag })}
          record={task.record === true && task.mode === 'play'} />
      )
  }
}

type StageProps = Pick<Parameters<typeof FollowStage>[0], 'mic' | 'inst' | 'header' | 'onDone'>

function Drill({ drill, ease, ...rest }: StageProps & { drill: ReturnType<typeof drillById>; ease: number }) {
  const [strip] = useState(() => {
    const notes = playsOf(rest.inst, drill.notes)
    const part = ease ? notes.slice(0, Math.max(3, Math.ceil(notes.length / (ease + 1)))) : notes
    return part.map((n, i) => ({ ...n, ...(n.hold && ease ? { hold: n.hold / 2 } : {}), start: i, beats: 1 }))
  })
  return <FollowStage {...rest} notes={strip} beat={0.65} tip={tipIn(drill.id, drill.tip, rest.inst.id === 'flauta' && rest.inst.system === 'baroque')} tolerance={drill.tolerance && drill.tolerance * (1 + ease)} />
}

function Learn({ song, bpm, ...rest }: StageProps & { song: Arrangement; bpm: number; keep: string }) {
  return (
    <FollowStage {...rest} notes={song.notes} beat={60 / bpm} beatsPerBar={song.beatsPerBar} bars={barsOf(song)}
      tip="Sem pressa: a música espera por você." />
  )
}

interface ResultProps {
  /** O que vem depois, em uma linha. */
  ahead?: string | undefined
  task: Task
  result: Outcome & { best: number | null }
  stuck: boolean
  partial: boolean
  header: ReactNode
  options: Choice[]
  mic: Microphone | null
  auto?: number
  /** O que foi tocado, para mostrar onde estão os tropeços. */
  song: { part: Arrangement; marks: (number | null)[] } | null
}

function Result({ task, result, stuck, partial, header, options, mic, auto, song, ahead }: ResultProps) {
  const { instrument: inst, settings: { headphones: phones } } = useStore()
  const full = task.kind === 'song' && task.mode === 'play' && task.together?.part !== 'second' && !partial && !(task.speed && task.speed < 1)
  const record = full && result.score > (result.best ?? -1)
  const misses = [...new Set(result.misses)].slice(0, 4).map((m) => m.replace('-', '−'))
  const title = task.kind === 'breath' ? 'Pronto, corpo aquecido'
    : result.short === 'time' ? 'Ainda foi pouco'
    : result.short === 'quiet' ? 'Quase não ouvi você'
    : task.kind === 'jam' ? 'Boa sessão'
    : stuck ? 'Este está teimoso'
      : record && result.best !== null ? 'Novo recorde!'
        : result.score >= 95 ? 'Excelente!' : result.score >= PASS ? 'Muito bem!' : result.score >= STUCK_BELOW ? 'Está saindo' : 'Primeiros passos'
  const timing = timingSay(result)
  const text = task.kind === 'breath' ? 'Agora o instrumento.'
    : result.short === 'time' ? 'Improvisar pede um tempo para o ouvido entrar na conversa. Fique mais um pouco com a base.'
    : result.short === 'quiet' ? `Toque mais perto do microfone${phones ? '' : ', ou use fone: a base pode cobrir o seu som'}.`
    : task.kind === 'jam' ? 'Uma frase que você gostou vale ouro. Repita amanhã.'
    : stuck ? 'Acontece com todo mundo. Como você quer seguir?'
      : misses.length ? `${misses.length === 1 ? 'A nota que mais pediu atenção foi' : 'As notas que mais pediram atenção foram'} ${misses.join(', ')}.${timing && ` ${timing}`}`
        : timing ? `As notas saíram certas. ${timing}`
        : result.score >= PASS ? 'Tudo no lugar.' : 'Mais uma vez, com calma, já melhora.'
  const stars = full ? starsFor(result.score) : 0
  const topped = record && result.best !== null
  useEffect(() => {
    if (stuck) return void cue('quase')
    if (!stars) return void cue('feito')
    // Uma nota por estrela, no passo em que elas acendem; o recorde fecha a frase.
    const waits = Array.from({ length: stars }, (_, i) => setTimeout(() => void cue('estrela', i), 350 + i * 190))
    if (topped) waits.push(setTimeout(() => void cue('recorde'), 500 + stars * 190))
    return () => waits.forEach(clearTimeout)
  }, [stuck, stars, topped])
  return (
    <main className="play result">
      <header className="bar">{header}</header>
      {!ungraded(task) && !stuck && result.score >= PASS && <Party pieces={record || result.score >= 95 ? 70 : 34} />}
      <section className="result-body">
        {!ungraded(task) && (
          <div className="score" style={{ '--part': result.score / 100 } as React.CSSProperties}>
            <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /><circle className="score-on" cx="50" cy="50" r="46" pathLength="1" /></svg>
            <strong><CountUp to={result.score} /></strong>
            <small>de 100</small>
            {full && <Stars count={stars} />}
            {record && result.best !== null && <Prop of="trofeu" size="full" />}
          </div>
        )}
        <div className="result-text">
          <p className="hint">{taskTitle(task)}{partial && ', versão reduzida'}</p>
          <h1 role="status">{title}</h1>
          <p>{text}</p>
          {record && result.best !== null && <p>Antes era {result.best}.</p>}
          {full && result.best !== null && !record && <p className="hint">Seu recorde é {result.best}.</p>}
          {song && song.marks.length > 1 && (
            <div className="result-map">
              <SongMap song={song.part} marks={song.marks} from={(task.kind === 'song' && task.bars?.[0]) || 0} hard={hardestPart(song.marks)} />
            </div>
          )}
          {ahead && <p>{ahead}</p>}
          <Choices options={options} mic={mic} inst={inst} auto={auto} />
        </div>
      </section>
    </main>
  )
}
