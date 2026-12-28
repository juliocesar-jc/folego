import { useEffect, useMemo, useState } from 'react'
import type { Microphone } from '../audio/microphone.ts'
import { barsName } from '../coach/bars.ts'
import { PASS, playerLevel } from '../coach/progress.ts'
import { fitOf } from '../coach/reach.ts'
import { Icon } from '../components/Icon.tsx'
import { Party } from '../components/Party.tsx'
import { Staircase } from '../components/Staircase.tsx'
import type { Instrument } from '../music/instrument.ts'
import { barsOf, sliceBars, type Level, type Song } from '../music/song.ts'
import { back, swap } from '../router.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'
import { Choices, type Choice } from './Choices.tsx'
import { climb, highest, isOver, startClimb, STEPS, type Climb } from './ladder.ts'
import { MicGate } from './mic.tsx'
import { RhythmStage } from './RhythmStage.tsx'
import { attemptOf, partFrom, type Outcome } from './task.ts'
import { useWakeLock } from './wakelock.ts'

/** Um trecho em repetição, cada vez um pouco mais rápido. Depois do primeiro toque, ninguém precisa tocar na tela. */
export function ClimbPractice({ song, options }: { song: Song; options: string }) {
  useWakeLock()
  usePracticeClock(false)
  const total = barsOf(song)
  const [part] = useState<[number, number]>(() => partFrom(options, total) ?? [0, total])
  return <MicGate>{(mic) => <Run song={song} part={part} whole={part[1] - part[0] === total} mic={mic} />}</MicGate>
}

/** O que dizer enquanto a contagem da próxima passada corre. */
function cueOf(c: Climb, bpm: number): string {
  const [last, before] = [c.passes.at(-1), c.passes.at(-2)]
  if (!last) return `Começamos a ${bpm} bpm`
  if (c.step > last.step) return `${last.score}! Agora a ${bpm}`
  if (c.step < last.step) return `Um pouco mais devagar, a ${bpm}`
  return before?.step === last.step && last.score > before.score ? `${last.score}, melhorou. De novo` : `${last.score}. De novo, igual`
}

function Run({ song, part, whole, mic }: { song: Song; part: [number, number]; whole: boolean; mic: Microphone }) {
  const { settings, set, attempts, addAttempt, instrument: inst } = useStore()
  const [state, setState] = useState(startClimb)
  /** Ninguém tocou na última passada: a música espera a pessoa voltar. */
  const [away, setAway] = useState(false)
  const [level] = useState(() => Math.max(fitOf(song, inst).level, playerLevel(attempts, inst.id)) as Level)
  const slice = useMemo(() => sliceBars(fitOf(song, inst).arrangement, ...part), [song, inst, part])
  const pulse = song.pulse ?? 1
  const shown = song.bpm / pulse
  const bpm = Math.round(song.bpm * STEPS[state.step]!)

  const finish = (o: Outcome) => {
    if (o.score === 0) return setAway(true)
    addAttempt(attemptOf({ kind: 'song', ref: song.id, mode: 'slow', bars: part }, o, 0, inst.id))
    setState((c) => climb(c, o.score))
  }
  const header = (
    <>
      <button className="round" aria-label="Sair da subida" onClick={back}><Icon name="close" /></button>
      <span className="chip">{whole ? song.title : `${barsName(part)[0]!.toUpperCase()}${barsName(part).slice(1)} de ${song.title}`}</span>
    </>
  )
  const stairs = <Staircase climb={state} bpm={shown} />

  if (isOver(state)) {
    const again: Choice = { label: 'Subir de novo', act: () => setState(startClimb()) }
    const leave: Choice = { label: 'Concluir', act: back }
    const top = highest(state)
    const play: Choice = whole
      ? { label: 'Tocar valendo', act: () => swap(`musica/${song.id}/play`) }
      : { label: 'Tocar inteira', act: () => swap(`musica/${song.id}/${state.done ? 'play' : 'slow'}`) }
    return (
      <main className="play result climb-end">
        <header className="bar">{header}</header>
        {state.done && <Party pieces={60} />}
        <section className="result-body">
          {stairs}
          <div className="result-text">
            <h1 role="status">{state.done ? 'Chegou ao andamento normal' : 'Por hoje, já valeu'}</h1>
            <p>{state.done
              ? `De ${Math.round(shown * STEPS[state.passes[0]!.step]!)} a ${Math.round(shown)} bpm em ${state.passes.length} passadas.`
              : top === null ? 'As mãos cansam antes da cabeça. Descanse e volte com calma.'
                : `Você firmou o trecho a ${Math.round(shown * STEPS[top]!)} bpm. Depois de uma noite de sono, ele costuma sair mais fácil.`}</p>
            <Choices options={state.done ? [play, leave, again] : [leave, again, play]} mic={mic} inst={inst} />
          </div>
        </section>
      </main>
    )
  }
  if (away) return (
    <main className="play">
      <header className="bar">{header}</header>
      <Waiting mic={mic} inst={inst} onBack={() => setAway(false)}>{stairs}</Waiting>
    </main>
  )
  return (
    <RhythmStage key={state.passes.length} mic={mic} inst={inst} song={slice} bpm={bpm} pulse={pulse} level={level} backing="metronome" record={false}
      lag={settings.lag} onLag={(lag) => set({ lag })} header={header} onDone={finish}
      cue={<span className={`climb-cue ${(state.passes.at(-1)?.score ?? 0) >= PASS ? 'good' : ''}`}>{cueOf(state, Math.round(bpm / pulse))}</span>} side={stairs} />
  )
}

/** Qualquer nota firme recomeça: a pessoa pode ter parado para beber água. */
function Waiting({ mic, inst, onBack, children }: { mic: Microphone; inst: Instrument; onBack: () => void; children: React.ReactNode }) {
  useEffect(() => {
    let used = false
    return mic.listen(inst, (r) => {
      if (used || !r.steady || r.steady.kind === 'silence') return
      used = true
      onBack()
    })
  // Só ao abrir: a função muda a cada desenho.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mic, inst])
  return (
    <section className="climb-wait">
      {children}
      <div>
        <h1 role="status">Toque uma nota para continuar</h1>
        <p>Não ouvi você na última passada. Ela não conta.</p>
      </div>
      <button className="quiet" onClick={onBack}>Continuar</button>
    </section>
  )
}
