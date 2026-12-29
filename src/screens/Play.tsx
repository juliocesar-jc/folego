import { Back } from '../components/Back.tsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Heard } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import { playNotes } from '../audio/synth.ts'
import { correct, describe } from '../coach/feedback.ts'
import { Harmonica } from '../components/Harmonica.tsx'
import { NoteBadge } from '../components/NoteBadge.tsx'
import { HARP_KEYS, buildHarp, tab, type Harp, type HarpKey, type HarpNote } from '../music/harmonica.ts'
import { noteName } from '../music/notes.ts'
import {
  describeHeard, hear, markMissed, release, score, skip, startTrial, TARGET_RATE, target, type Trial, type TrialKind,
} from '../music/trial.ts'
import type { Result, Results } from '../results.ts'
import { spotPlay, type Instrument } from '../music/instrument.ts'
import { heardKey, heardPlays } from '../practice/heard.ts'
import { keepSound } from '../sounds.ts'

const QUIET_HINT_MS = 7000
const VERB = { blow: 'Sopre', draw: 'Aspire' } as const
const HEARD_VERB = { blow: 'Soprado', draw: 'Aspirado' } as const

interface Props {
  mic: Microphone
  harp: Harp
  results: Results
  onResult: (r: Result) => void
  onSwitch: (k: HarpKey) => void
  onHome: () => void
}

export function Play({ mic, harp, results, onResult, onSwitch, onHome }: Props) {
  const inst = useMemo<Instrument>(() => ({ id: 'gaita', harp }), [harp])
  const [heard, setHeard] = useState<Heard>({ kind: 'silence' })
  const [trial, setTrial] = useState<Trial | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [quietFor, setQuietFor] = useState(false)
  const [other, setOther] = useState<HarpKey | null>(null)
  const [keeping, setKeeping] = useState(false)
  const asked = useRef<string | null>(null)
  const stage = useRef<HTMLDivElement>(null)

  const keep = useCallback((what: string, samples: Float32Array) => {
    keepSound({ harp: harp.key, asked: asked.current ?? '', heard: what, sampleRate: mic.sampleRate, samples })
  }, [harp, mic])

  useEffect(() => {
    let shown = ''
    return mic.listen(inst, (r) => {
      stage.current?.style.setProperty('--level', r.level.toFixed(2))
      const key = heardKey(r.heard)
      if (key !== shown) {
        shown = key
        setHeard(r.heard)
        if (r.heard.kind === 'silence') setTrial((t) => t && release(t))
      }
      setOther(r.otherHarp)
      const { steady } = r
      if (steady) {
        if (mic.keepSounds && asked.current) keep(describeHeard(steady), mic.snapshot())
        setTrial((t) => t && hear(t, steady))
      }
    })
  }, [mic, harp, inst, keep])

  const want = trial ? target(trial) : undefined
  useEffect(() => {
    asked.current = want ? tab(want) : null
    mic.keepSounds = keeping && want !== undefined
  }, [want, keeping, mic])

  const index = trial?.index
  const silent = heard.kind === 'silence'

  useEffect(() => {
    setQuietFor(false)
    if (!silent) return
    const id = setTimeout(() => setQuietFor(true), QUIET_HINT_MS)
    return () => clearTimeout(id)
  }, [silent, index])

  const finished = trial !== null && !want
  const saved = useRef<Trial | null>(null)
  useEffect(() => {
    if (!finished || !trial || saved.current === trial) return
    saved.current = trial
    onResult({
      kind: trial.kind, items: trial.items, at: new Date().toISOString(), sampleRate: mic.sampleRate, noise: mic.noise,
    })
  }, [finished, trial, mic, onResult])

  const start = useCallback((kind: TrialKind) => {
    saved.current = null
    setChoosing(false)
    setTrial(startTrial(harp, kind))
  }, [harp])

  const miss = () => {
    if (!trial) return
    if (mic.keepSounds) keep('o app errou', mic.recentSound())
    setTrial(markMissed(trial))
  }

  const example = () => want && mic.mute(playNotes(mic.context, [{ midi: want.midi, from: 0, seconds: 1.1 }]).length + 350)

  const letter = harp.label.letter
  const playing = !choosing && !finished

  return (
    <main className="play" ref={stage}>
      <header className="bar">
        {trial || choosing ? <Back label={trial && !finished ? 'Parar teste' : 'Voltar a tocar livre'} leave={!!trial && !finished} onClick={() => { setTrial(null); setChoosing(false) }} /> : <Back onClick={onHome} />}
        <span className="chip">Gaita em {harp.label.name} ({letter})</span>
        {!finished && !choosing && <span className="meter" aria-hidden="true"><i /></span>}
        {!trial && !choosing && <button className="primary small" aria-label="Testar esta gaita" onClick={() => setChoosing(true)}>Testar</button>}
        {want && trial && <span className="count">{trial.index + 1} de {trial.items.length}</span>}
      </header>

      {trial && !finished && (
        <ol className="dots" aria-hidden="true">
          {trial.items.map((it, i) => <li key={i} className={i === trial.index ? 'now' : (it.outcome ?? '')} />)}
        </ol>
      )}

      {choosing && <Choose onStart={start} keeping={keeping} onKeeping={setKeeping} />}
      {other && playing && (
        <div className="swap" role="status">
          <p>Isso soa como a gaita em {buildHarp(other).label.name} ({buildHarp(other).label.letter}).</p>
          <button className="quiet" onClick={() => onSwitch(other)}>Trocar para ela</button>
        </div>
      )}
      {finished && trial && (
        <Finished trial={trial} harp={harp} results={results} onAgain={() => start(trial.kind)} onSwitch={onSwitch} onHome={onHome} />
      )}

      {playing && (
        <section className="stage">
          {want && trial ? (
            <>
              <div className="pop" key={trial.index}>
                <NoteBadge note={want} flats={harp.flats} verb={VERB[want.dir]} />
              </div>
              <div className="coach">
                <p role="status">
                  {trial.last
                    ? correct(inst, trial.last, spotPlay(harp, want))
                    : quietFor
                      ? 'Ainda não ouvi nada. Chegue mais perto do microfone.'
                      : trial.index === 0
                        ? 'Toque a nota indicada. Eu passo para a próxima sozinho.'
                        : 'Isso! Agora esta.'}
                </p>
                <div className="actions">
                  <button className="quiet" onClick={example}>Ouvir a nota</button>
                  <button className="quiet" onClick={() => setTrial(skip(trial))}>Pular</button>
                  <button className="quiet" onClick={miss}>O app errou</button>
                </div>
              </div>
            </>
          ) : (
            <Free heard={heard} harp={harp} />
          )}
        </section>
      )}

      {playing && (
        <div className="harp-holder">
          <Harmonica
            letter={letter}
            lit={heardPlays(inst, heard).flatMap((p) => p.spot ?? [])}
            targets={want && [want]}
            label={`Gaita em ${harp.label.name} com o furo tocado aceso`}
          />
        </div>
      )}
    </main>
  )
}

function Free({ heard, harp }: { heard: Heard; harp: Harp }) {
  if (heard.kind === 'note') {
    const [note, also] = heard.notes as [HarpNote, HarpNote?]
    const offset = Math.max(-50, Math.min(50, heard.cents))
    return (
      <>
        <NoteBadge note={note} also={also} flats={harp.flats} verb={HEARD_VERB[note.dir]} />
        <div className="tuning">
          <span className="tuning-track"><i style={{ left: `${50 + offset}%` }} /></span>
          <span className="tuning-text">
            {Math.abs(offset) <= 15 ? 'Afinada' : offset < 0 ? 'Um pouco grave' : 'Um pouco aguda'}
          </span>
        </div>
      </>
    )
  }
  if (heard.kind === 'bend') {
    const { name, letter } = noteName(heard.midi, harp.flats)
    return (
      <div className="coach wide">
        <h1>{name} <span className="letter">({letter})</span></h1>
        <p>Nota dobrada, o famoso bend, no furo {heard.from.hole}. {describe(heard)}</p>
      </div>
    )
  }
  const text = describe(heard)
  return (
    <div className="coach wide">
      <h1>{heard.kind === 'two' ? 'Dois furos juntos' : heard.kind === 'unclear' ? 'Quase' : 'Toque um furo'}</h1>
      <p>{text ?? 'Qualquer um. O furo acende aqui embaixo, laranja para soprar e azul para aspirar.'}</p>
    </div>
  )
}

interface ChooseProps {
  onStart: (k: TrialKind) => void
  keeping: boolean
  onKeeping: (on: boolean) => void
}

function Choose({ onStart, keeping, onKeeping }: ChooseProps) {
  return (
    <section className="choose">
      <h1>Vamos testar o meu ouvido</h1>
      <p>
        Eu mostro um furo e você toca. Se tocar certo e eu não reconhecer, use “O app errou”.
      </p>
      <div className="options">
        <button className="option" onClick={() => onStart('quick')}>
          <strong>Rápido</strong>
          <span>8 notas, nos furos 4 a 7. Os mais fáceis para começar.</span>
        </button>
        <button className="option" onClick={() => onStart('full')}>
          <strong>Completo</strong>
          <span>20 notas, nos 10 furos. Pode pular as que ainda não saem.</span>
        </button>
      </div>
      <label className="keep">
        <input type="checkbox" checked={keeping} onChange={(e) => onKeeping(e.target.checked)} />
        <span>Guardar os sons para baixar no fim. Somem ao fechar o app.</span>
      </label>
    </section>
  )
}

interface FinishedProps {
  trial: Trial
  harp: Harp
  results: Results
  onAgain: () => void
  onSwitch: (k: HarpKey) => void
  onHome: () => void
}

function Finished({ trial, harp, results, onAgain, onSwitch, onHome }: FinishedProps) {
  const s = score(trial.items)
  const next = HARP_KEYS.find((k) => k !== harp.key && !results[k])
  const good = s.tried > 0 && s.ok / s.tried >= TARGET_RATE
  return (
    <section className="finished">
      <div className="finished-harp">
        <Harmonica letter={harp.label.letter} marks={trial.items} label="Resultado por furo: soprar em cima, aspirar embaixo" />
        <ul className="legend">
          <li className="ok">Reconhecida</li>
          <li className="missed">Não reconhecida</li>
          <li className="skipped">Pulada</li>
        </ul>
        <p className="hint">Em cima, soprar. Embaixo, aspirar.</p>
      </div>
      <div className="finished-text">
        <h1>{s.tried === 0 ? 'Teste pulado' : `Reconheci ${s.ok} de ${s.tried}`}</h1>
        <p>
          {s.tried === 0
            ? 'Nenhuma nota foi testada desta vez.'
            : good
              ? 'Ouvi muito bem esta gaita.'
              : 'Ainda preciso melhorar nesta gaita. O resultado mostra onde errei.'}
          {s.skipped > 0 && s.tried > 0 && ` Você pulou ${s.skipped}, e isso não conta contra.`}
        </p>
        <div className="actions">
          {next
            ? <button className="primary" onClick={() => onSwitch(next)}>Ir para a gaita em {buildHarp(next).label.name}</button>
            : <button className="primary" onClick={onHome}>Ver resultado geral</button>}
          {next && <button className="quiet" onClick={onHome}>Ver resultado</button>}
          <button className="quiet" onClick={onAgain}>Repetir</button>
        </div>
      </div>
    </section>
  )
}
