import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon.tsx'
import { parseChoice, type Choice } from '../jam/choice.ts'
import { CLIMAS, climaById, keyAdvice, keysFor, nameOf } from '../jam/climas.ts'
import { Drum } from '../jam/Drum.tsx'
import { Echo, type EchoResult } from '../jam/Echo.tsx'
import { EchoEnding, FreeEnding } from '../jam/Ending.tsx'
import { Free, type FreeResult } from '../jam/Free.tsx'
import { groundOf, LEVELS, levelName } from '../jam/phrases.ts'
import { Tempo } from '../jam/Tempo.tsx'
import { MicGate } from '../practice/mic.tsx'
import { back } from '../router.ts'
import { joinChoice } from '../store/merge.ts'
import { useStore } from '../store/store.tsx'
import '../jam/jam.css'

type Stage = { at: 'escolha' } | { at: 'tocando'; deaf: boolean } | { at: 'fim'; free: FreeResult } | { at: 'fim'; echo: EchoResult }

/** Quem já passou pelos primeiros bends vê as notas deles; para os outros, elas só atrapalhariam. */
const BENT = 70

/** Tocar sem música escrita: com a banda, ou em conversa com o app. */
export function Improvise() {
  const { instrument: inst, settings, attempts, set, addAttempt } = useStore()
  const [choice, setChoice] = useState(() => parseChoice(settings.jam))
  const [stage, setStage] = useState<Stage>({ at: 'escolha' })
  const kept = useRef(choice)
  useEffect(() => {
    if (kept.current !== choice) set({ jam: joinChoice(settings.jam, (kept.current = choice)) })
  }, [choice, settings.jam, set])
  const change = (c: Partial<Choice>) => setChoice((old) => ({ ...old, ...c }))

  // Na tela baixa os climas correm de lado: o escolhido precisa aparecer.
  const words = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = words.current
    const on = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && on && row.scrollWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2
  }, [choice.clima, choice.mode, stage.at])

  const clima = climaById(choice.clima)
  const keys = useMemo(() => keysFor(clima, inst), [clima, inst])
  const slot = `${clima.id}/${inst.id === 'gaita' ? inst.harp.key : inst.id}`
  const tuning = keys.find((k) => k.tonic === choice.keys[slot]) ?? keys[0]!
  const bpm = choice.tempos[clima.id] ?? clima.bpm
  const skilled = useMemo(() => attempts.some((a) => a.skill === 'bends' && a.score >= BENT), [attempts])
  const bends = inst.id === 'gaita' && (choice.bends ?? skilled)
  const ground = useMemo(() => groundOf(inst, choice.flavour, bends), [inst, choice.flavour, bends])
  const level = choice.level[inst.id] ?? 1

  const home = () => setStage({ at: 'escolha' })
  const play = (deaf = false) => setStage({ at: 'tocando', deaf })
  const onTempo = (next: number) => setChoice((c) => ({ ...c, tempos: { ...c.tempos, [clima.id]: next } }))
  const onLevel = (next: number) => setChoice((c) => ({ ...c, level: { ...c.level, [inst.id]: next }, best: { ...c.best, [inst.id]: Math.max(next, c.best[inst.id] ?? 1) } }))

  if (stage.at === 'tocando' && choice.mode === 'livre') {
    const props = {
      inst, clima, tuning, bpm, bends, phones: settings.headphones, lag: settings.lag, onTempo, onLeave: home,
      onEnd: (free: FreeResult) => {
        // Um minuto com a banda já é ter improvisado.
        if (free.seconds >= 60) addAttempt({ kind: 'jam', ref: `livre-${clima.id}`, instrument: inst.id, score: 100, misses: [] })
        setStage({ at: 'fim', free })
      },
    }
    if (stage.deaf) return <Free mic={null} {...props} />
    return <MicGate onLeave={home} instead={{ label: 'Tocar sem microfone', go: () => play(true) }}>{(mic) => <Free mic={mic} {...props} />}</MicGate>
  }
  if (stage.at === 'tocando') {
    return (
      <MicGate onLeave={home}>{(mic) => (
        <Echo mic={mic} inst={inst} flavour={choice.flavour} own={choice.own} bends={bends} phones={settings.headphones} lag={settings.lag} level={level} onLevel={onLevel} onLeave={home}
          onEnd={(echo) => {
            if (echo.phrases >= 4) addAttempt({ kind: 'ear', ref: 'ear', instrument: inst.id, score: echo.score, misses: [] })
            setStage({ at: 'fim', echo })
          }} />
      )}</MicGate>
    )
  }
  if (stage.at === 'fim') {
    return 'free' in stage
      ? <FreeEnding result={stage.free} clima={clima} tuning={tuning} bpm={bpm} inst={inst} phones={settings.headphones} onAgain={() => play(!stage.free.summary)} onLeave={home} />
      : <EchoEnding result={stage.echo} ground={ground} own={choice.own} onAgain={() => play()} onLeave={home} />
  }

  const free = choice.mode === 'livre'
  const phones = settings.headphones
  return (
    <main className="play jam-room choosing">
      <header className="bar">
        <button className="round" aria-label="Voltar" onClick={back}><Icon name="close" /></button>
        <h1 className="chip">Improvisar</h1>
        <span className="grow" />
        <div className="segmented" role="group" aria-label="Como tocar">
          <button aria-pressed={free} onClick={() => change({ mode: 'livre' })}>Com a banda</button>
          <button aria-pressed={!free} onClick={() => change({ mode: 'eco' })}>Pergunta e resposta</button>
        </div>
      </header>
      <div className="jam-stage">
        {free
          ? <Drum marks={clima.bars.map((b) => nameOf(b, tuning.tonic, inst))} at={null} big={<><Icon name="play" fill />Tocar</>} small={`em ${tuning.name}`} onPress={() => play()} />
          : <Drum marks={['1', '2', '3', '4']} at={null} big={<><Icon name="play" fill />Tocar</>} small={`nível ${level}`} onPress={() => play()} />}
        <div className="choose-side">
          {free ? (
            <>
              <div className="words" ref={words} role="group" aria-label="Clima">
                {CLIMAS.map((c) => <button key={c.id} aria-pressed={c.id === clima.id} onClick={() => change({ clima: c.id })}>{c.name}</button>)}
              </div>
              <p className="choose-say" role="status"><strong>{clima.feel}</strong> {keyAdvice(inst, tuning)}</p>
              <div className="choose-row">
                {keys.length > 1 && (
                  <div className="segmented" role="group" aria-label="Tom da banda">
                    {keys.map((k) => <button key={k.tonic} aria-pressed={k === tuning} aria-label={k.position ? `${k.name}, ${k.position}ª posição` : k.name} onClick={() => change({ keys: { ...choice.keys, [slot]: k.tonic } })}>{k.name}{k.position && <small> {k.position}ª</small>}</button>)}
                  </div>
                )}
                <Tempo bpm={bpm} pulse={clima.pulse ?? 1} onChange={onTempo} />
              </div>
            </>
          ) : (
            <>
              <div className="words big" role="group" aria-label="Notas">
                <button aria-pressed={choice.flavour === 'cinco'} onClick={() => change({ flavour: 'cinco' })}>Cinco notas</button>
                <button aria-pressed={choice.flavour === 'blues'} onClick={() => change({ flavour: 'blues' })}>Blues</button>
              </div>
              <p className="choose-say" role="status"><strong>{choice.own ? 'Eu puxo uma frase, você responde com outra.' : 'Eu toco uma frase, você devolve de ouvido.'}</strong> Tudo em {ground.key}, com <span className="labels">{ground.pool.map((p) => p.label).slice(ground.home, ground.home + 5).join(' ')}</span></p>
              <div className="steps" role="group" aria-label="Nível">
                {LEVELS.map((_, i) => <button key={i} aria-pressed={i + 1 === level} aria-label={`Nível ${i + 1}: ${levelName(i + 1, ground)}`} style={{ '--i': i } as React.CSSProperties} onClick={() => onLevel(i + 1)}><i />{i + 1}</button>)}
              </div>
              <p className="steps-name">{levelName(level, ground)}</p>
            </>
          )}
          <div className="choose-row">
            {!free && <label className="keep"><input type="checkbox" checked={choice.own} onChange={(e) => change({ own: e.target.checked })} />Responder do meu jeito</label>}
            <label className="keep"><input type="checkbox" checked={phones} onChange={(e) => set({ headphones: e.target.checked })} />Estou de fone</label>
            {inst.id === 'gaita' && <label className="keep"><input type="checkbox" checked={bends} onChange={(e) => change({ bends: e.target.checked })} />Já faço bends</label>}
          </div>
          {!phones && <p className="hint">{free ? 'Com fone é melhor: a banda toca no volume certo e eu ouço só você.' : 'Sem fone também dá: na sua vez, só o pandeiro na tela conta o tempo.'}</p>}
        </div>
      </div>
    </main>
  )
}
