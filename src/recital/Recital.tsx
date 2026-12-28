import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAudio } from '../audio/context.ts'
import { cue } from '../audio/cues.ts'
import type { Microphone } from '../audio/microphone.ts'
import { applause } from '../audio/synth.ts'
import { loadBank } from '../audio/bank.ts'
import { PASS, playerLevel } from '../coach/progress.ts'
import { fitOf } from '../coach/reach.ts'
import { BeforeAfter } from '../components/BeforeAfter.tsx'
import { Icon } from '../components/Icon.tsx'
import { Party } from '../components/Party.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { artOf } from '../library/artwork.ts'
import { instrumentLabel } from '../music/instrument.ts'
import type { Level, Song } from '../music/song.ts'
import { MicGate } from '../practice/mic.tsx'
import { RhythmStage } from '../practice/RhythmStage.tsx'
import { attemptOf, type Outcome } from '../practice/task.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { back } from '../router.ts'
import { db, type Recording } from '../store/db.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'
import { drawPoster, H, posterFile, W } from './poster.ts'
import './recital.css'

type Act = { at: 'programme' } | { at: 'stage'; round: number } | { at: 'bow'; outcome: Outcome; take: Recording | null; when: number }

/** A música inteira, uma vez, como em uma apresentação: programa, luz apagada, aplauso e o cartaz da noite. */
export function Recital({ song }: { song: Song }) {
  useWakeLock()
  usePracticeClock(false)
  const { addAttempt, instrument: inst } = useStore()
  const [act, setAct] = useState<Act>({ at: 'programme' })
  const [round, setRound] = useState(0)

  const finish = useCallback((outcome: Outcome) => {
    const when = Date.now()
    if (outcome.score > 0) addAttempt({ ...attemptOf({ kind: 'song', ref: song.id, mode: 'play' }, outcome, 0, inst.id), stage: 'recital' })
    const take: Recording | null = outcome.recording && outcome.score > 0
      ? { id: crypto.randomUUID(), at: when, song: song.id, score: outcome.score, audio: outcome.recording, recital: true, ...(outcome.lead ? { lead: outcome.lead } : {}) } : null
    if (take) void db.recordings.add(take)
    setAct({ at: 'bow', outcome, take, when })
  }, [song, inst, addAttempt])
  const begin = () => {
    // A plateia chega antes de a música acabar.
    void loadBank('plateia').catch(() => undefined)
    setAct({ at: 'stage', round: round + 1 })
    setRound(round + 1)
  }

  if (act.at === 'programme') return <Programme song={song} onBegin={begin} />
  if (act.at === 'stage') return <MicGate onLeave={() => setAct({ at: 'programme' })}>{(mic) => <Stage key={act.round} song={song} mic={mic} onDone={finish} />}</MicGate>
  if (!act.outcome.score) {
    return (
      <main className="calibrate velvet">
        <h1>Não ouvi você tocar</h1>
        <p>Pode ter sido o microfone ou a distância. Esta vez não conta.</p>
        <div className="actions"><button className="primary" onClick={begin}>Tentar de novo</button><button className="quiet" onClick={back}>Sair</button></div>
      </main>
    )
  }
  return <Bow song={song} outcome={act.outcome} take={act.take} when={act.when} onAgain={begin} />
}

function Programme({ song, onBegin }: { song: Song; onBegin: () => void }) {
  const { settings, set, instrument: inst } = useStore()
  const seconds = Math.round((song.beats * 60) / song.bpm)
  return (
    <main className="programme velvet">
      <button className="round" aria-label="Voltar" onClick={back}><Icon name="back" /></button>
      <div className="programme-art"><SongCover song={song} size="big" /></div>
      <div className="programme-text">
        <h1>{song.title}</h1>
        <p className="programme-by">{song.author}</p>
        <dl>
          <div><dt>Instrumento</dt><dd>{instrumentLabel(inst)}</dd></div>
          <div><dt>Duração</dt><dd>{seconds < 60 ? `${seconds} segundos` : `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')}`}</dd></div>
        </dl>
        <p>Você toca do começo ao fim, uma vez. Se errar, siga em frente: a plateia só fica sabendo no aplauso.</p>
        <label className="keep">
          <input type="checkbox" checked={settings.headphones} onChange={(e) => set({ headphones: e.target.checked })} />
          <span>Estou com fone, quero a banda comigo</span>
        </label>
        <button className="primary" onClick={onBegin}>Apagar a luz e começar</button>
      </div>
    </main>
  )
}

function Stage({ song, mic, onDone }: { song: Song; mic: Microphone; onDone: (o: Outcome) => void }) {
  const { settings, set, attempts, instrument: inst } = useStore()
  const { arrangement, level } = useMemo(() => fitOf(song, inst), [song, inst])
  return (
    <RhythmStage
      recital record mic={mic} inst={inst} song={arrangement} bpm={song.bpm} pulse={song.pulse ?? 1}
      level={Math.max(level, playerLevel(attempts, inst.id)) as Level}
      // Sem fone, só a contagem: metrônomo em recital quebraria a cena.
      backing={settings.headphones ? 'band' : 'none'} lag={settings.lag} onLag={(lag) => set({ lag })}
      header={<><button className="round" aria-label="Sair do recital" onClick={back}><Icon name="close" /></button><span className="chip">{song.title}</span></>}
      onDone={onDone}
    />
  )
}

function Bow({ song, outcome, take, when, onAgain }: { song: Song; outcome: Outcome; take: Recording | null; when: number; onAgain: () => void }) {
  const { settings, set, instrument: inst } = useStore()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [name, setName] = useState(settings.stageName)
  const art = artOf(song)
  const good = outcome.score >= PASS
  const night = useMemo(() => ({ title: song.title, author: song.author, instrument: instrumentLabel(inst), name, at: when, score: outcome.score }), [song, inst, name, when, outcome])
  // A primeira gravação da música, se houver: é contra ela que a noite de hoje impressiona.
  const [takes, setTakes] = useState<Recording[]>(take ? [take] : [])
  useEffect(() => {
    if (!take) return
    let on = true
    db.recordings.where('song').equals(song.id).sortBy('at').then(([first]) => on && first && first.id !== take.id && setTakes([first, take]), () => undefined)
    return () => { on = false }
  }, [take, song])
  useEffect(() => {
    if (settings.cues) void getAudio().then((context) => applause(context, good ? 0.6 : 0.42))
    const later = setTimeout(() => void cue(good ? 'recorde' : 'feito'), 900)
    return () => clearTimeout(later)
    // O aplauso é da chegada nesta tela, e não de cada ajuste mexido nela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    const later = setTimeout(() => canvas.current && void drawPoster(canvas.current, night, art), 120)
    return () => clearTimeout(later)
  }, [night, art])

  const save = async () => {
    const file = await posterFile(canvas.current!, song.title)
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name })
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 4000)
  }
  const share = async () => {
    const file = await posterFile(canvas.current!, song.title)
    // Fechar a janela de compartilhar também chega aqui como erro, e não é um.
    await navigator.share({ files: [file], title: `Recital: ${song.title}` }).catch(() => undefined)
  }
  const shares = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })

  return (
    <main className="bow velvet">
      <Party pieces={good ? 80 : 40} />
      <canvas ref={canvas} className="poster" width={W} height={H} role="img" aria-label={`Cartaz do recital de ${song.title}`} />
      <div className="bow-text">
        <h1 role="status">{good ? 'Bravo!' : 'Você foi até o fim'}</h1>
        <p>{good ? `${outcome.score} de 100, do começo ao fim, sem parar.` : `${outcome.score} de 100. Tocar inteira, sem parar, já é outra conquista.`}</p>
        {takes.length > 0 && <div className="bow-sound"><h2>{takes.length > 1 ? 'Da primeira vez até hoje' : 'Ouça a sua apresentação'}</h2><BeforeAfter song={song} list={takes} onRemove={() => undefined} /></div>}
        <label className="bow-name"><span>Nome no cartaz, se quiser</span><input value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} onBlur={() => set({ stageName: name.trim() })} /></label>
        <div className="actions">
          <button className="primary" onClick={() => void save()}>Guardar o cartaz</button>
          {shares && <button className="quiet" onClick={() => void share()}>Compartilhar</button>}
          <button className="quiet" onClick={onAgain}>Tocar outra vez</button>
          <button className="quiet" onClick={back}>Concluir</button>
        </div>
        <p className="hint">A gravação e o cartaz ficam só neste aparelho.</p>
      </div>
    </main>
  )
}
