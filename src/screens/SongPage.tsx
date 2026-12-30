import { Back } from '../components/Back.tsx'
import { useState } from 'react'
import { barsName } from '../coach/bars.ts'
import { goalOf } from '../coach/plan.ts'
import { nextMode, songReport, type SongMode } from '../coach/progress.ts'
import { fitOf, knownSkills } from '../coach/reach.ts'
import { FavButton } from '../components/FavButton.tsx'
import { Icon, Stars } from '../components/Icon.tsx'
import { PlayTogether } from '../components/PlayTogether.tsx'
import { Recordings } from '../components/Recordings.tsx'
import { Scene } from '../components/Photo.tsx'
import { SHOWCASE_EDGE } from '../components/Showcase.tsx'
import { Study } from '../components/Study.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { Video } from '../components/Video.tsx'
import { artOf, type Artwork } from '../library/artwork.ts'
import { SongPrint } from '../components/SongPrint.tsx'
import { Staff } from '../components/Staff.tsx'
import { TabSheet } from '../components/TabSheet.tsx'
import { lessonsOf, SKILLS, drillById } from '../content/lessons.ts'
import { INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import { barsOf, type Song } from '../music/song.ts'
import { Exercise } from '../practice/Exercise.tsx'
import { MODE_NAME, partFrom, togetherFrom, type Task } from '../practice/task.ts'
import { percent, rememberSpeed, speedFrom, speedOf, SPEEDS, USUAL } from '../practice/speeds.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { dropDraft } from '../library/unfinished.ts'
import { Listen } from '../player.tsx'
import { back, go } from '../router.ts'
import { useFavorites } from '../store/favorites.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'

export { Recordings }

const MODES: { mode: SongMode; text: string }[] = [
  { mode: 'learn', text: 'A tablatura espera a nota certa' },
  { mode: 'slow', text: 'No metrônomo, na velocidade que você escolher' },
  { mode: 'play', text: 'No andamento normal, valendo recorde' },
]

/** De quem é a obra da capa, com a ficha no museu. */
export function ArtCredit({ of }: { of: Artwork }) {
  return <p className="art-credit">Capa: <a href={of.url} target="_blank" rel="noreferrer">{of.work}</a>, {[of.artist, of.year].filter(Boolean).join(', ')}. {of.museum}.</p>
}

/** A porta para o guia em 3D: o recurso principal de qualquer música, com notas prontas. */
export function Theater({ song, inst }: { song: Song; inst: InstrumentId }) {
  return (
    <button className="theater" style={{ background: SHOWCASE_EDGE[inst] }} onClick={(e) => go(`musica/${song.id}/ver`, e.currentTarget)}>
      <Scene of={inst} tall={matchMedia('(max-width: 620px)').matches} />
      <i aria-hidden="true"><Icon name="play" fill /></i>
      <span><strong>Ver tocando</strong><span>Nota por nota, no seu ritmo</span></span>
    </button>
  )
}

export function SongPage({ song }: { song: Song }) {
  const { attempts, coach, settings, set, today, instrument: inst, removeSong } = useStore()
  const [bars, setBars] = useState<[number, number] | null>(null)
  const [record, setRecord] = useState(false)
  const pace = `${inst.id}/${song.id}`
  const [speed, setSpeed] = useState(() => speedOf(pace))
  const { arrangement, needs } = fitOf(song, inst)
  const report = songReport(song.id, attempts, inst.id)
  const suggested = nextMode(song.id, attempts, inst.id)
  const best = { learn: report.learn, slow: report.slow, play: report.record }
  const known = knownSkills(attempts)
  const art = artOf(song)
  const { has, toggle } = useFavorites()
  const fav = { id: song.id, title: song.title, artist: song.author }
  const missing = needs.filter((n) => !known.has(n))
  const lessonFor = (skill: string) => lessonsOf(inst.id).find((l) => l.exercise.kind === 'drill' && drillById(l.exercise.drill).skill === skill)

  const start = (mode: SongMode | 'subir', part = bars) => {
    const query = new URLSearchParams({ ...(part ? { de: String(part[0]), ate: String(part[1]) } : {}), ...(record && mode === 'play' && !part ? { gravar: '1' } : {}), ...(mode === 'slow' && speed !== USUAL ? { vel: String(speed) } : {}) })
    go(`musica/${song.id}/${mode}${query.size ? `/${query}` : ''}`)
  }

  return (
    <main className="page song-page">
      <header className="song-hero" style={{ '--ground': art.ground } as React.CSSProperties}>
        <Back />
        <div className="record-art"><i className="vinyl" aria-hidden="true" /><SongCover song={song} size="big" /><Listen id={song.id} title={song.title} /></div>
        <div>
          <h1>{song.title}</h1>
          <p>{song.author}. {song.origin}. {INSTRUMENTS[inst.id].name}.</p>
          <Stars count={report.stars} />
          <div className="actions">
            <button className="primary" onClick={() => start(suggested)}>Treinar</button>
            <FavButton wide song={{ id: song.id, title: song.title, artist: song.author }} />
          </div>
        </div>
      </header>
      {arrangement.missing > 0 && (
        <p className="problem" role="status">
          {arrangement.missing} {arrangement.missing === 1 ? 'nota não existe' : 'notas não existem'} neste instrumento, mesmo mudando o tom. Elas ficaram de fora da melodia.
        </p>
      )}
      <Study song={song} arrangement={arrangement} value={bars} onChange={setBars} onTrain={start} suggested={report.slow !== null || report.record !== null ? 'slow' : suggested} />
      <section className="modes" aria-label={bars ? `Treinar ${barsName(bars)}` : 'Treinar'}>
        {MODES.map(({ mode, text }, i) => (
          <button key={mode} className={`option ${mode === suggested ? 'suggested' : ''}`} onClick={() => start(mode)}>
            <span className="mode-ring" style={{ '--score': `${best[mode] ?? 0}%` } as React.CSSProperties} aria-hidden="true">{best[mode] ?? i + 1}</span>
            <strong>{MODE_NAME[mode]}</strong>
            <span>{mode === 'slow' ? `No metrônomo, a ${percent(speed)}: ${Math.round((song.bpm * speed) / (song.pulse ?? 1))} batidas por minuto` : text}</span>
            <small>{bars ? `Só ${bars[1] - bars[0] === 1 ? 'o' : 'os'} ${barsName(bars)}` : best[mode] !== null ? `Melhor nota: ${best[mode]}` : mode === suggested ? 'Comece por aqui' : 'Ainda não tentou'}</small>
          </button>
        ))}
      </section>
      <fieldset className="pace">
        <legend>Velocidade do Ritmo lento</legend>
        <div className="segmented">
          {SPEEDS.map((s) => <label key={s}><input type="radio" name="velocidade" checked={s === speed} onChange={() => { setSpeed(s); rememberSpeed(pace, s) }} /><span>{percent(s)}</span></label>)}
        </div>
        {speed < USUAL && <p className="hint">Abaixo de {percent(USUAL)}, vale como estudo e não entra na melhor nota.</p>}
      </fieldset>
      <div className="see-hear">
        <section><h2>{INSTRUMENTS[inst.id].name} em 3D</h2><Theater song={song} inst={inst.id} /></section>
        <Video song={{ title: song.title, artist: song.author }} instrument={inst.id} art={art} />
      </div>
      <PlayTogether song={song} chords={arrangement.chords.length > 0} />
      {missing.length > 0 && (
        <section className="card tint needs">
          <h2>Esta música pede técnica nova</h2>
          <ul>
            {missing.map((n) => {
              const lesson = lessonFor(n)
              return (
                <li key={n}>
                  <span><strong>{SKILLS[n].name}</strong>. {SKILLS[n].tip}.</span>
                  {lesson && <button className="quiet" onClick={() => go(`licao/${lesson.id}`)}>Ver a lição</button>}
                </li>
              )
            })}
          </ul>
          <p className="hint">Você pode tentar assim mesmo no modo Aprender.</p>
        </section>
      )}
      <section className="panel song-options">
        <label className="keep">
          <input type="checkbox" checked={settings.headphones} onChange={(e) => set({ headphones: e.target.checked })} />
          <span>Estou com fone. No modo Tocar, entra o acompanhamento.</span>
        </label>
        <label className="keep">
          <input type="checkbox" checked={record} disabled={!!bars} onChange={(e) => setRecord(e.target.checked)} />
          <span>Gravar no modo Tocar. Fica só neste aparelho.</span>
        </label>
        {goalOf(coach) === song.id
          ? <p className="hint">Esta é a música da sua meta.</p>
          : <button className="quiet" onClick={() => set({ goalSong: song.id, goalSince: today })}>Fazer desta a música da meta</button>}
        {song.own && (
          <div className="actions">
            <button className="quiet" onClick={() => go(`adicionar/editor/${song.id}`)}>Editar as notas</button>
            <button className="quiet" onClick={() => {
              if (!confirm(`Apagar “${song.title}”? Suas notas nela continuam no histórico.`)) return
              dropDraft(song.id)
              if (has(fav)) toggle(fav)
              removeSong(song.id)
              // Volta para de onde veio, sem deixar no histórico a página que não existe mais.
              back()
            }}>Apagar</button>
          </div>
        )}
      </section>
      <TabSheet arrangement={arrangement} inst={inst.id} />
      <SongPrint song={song} arrangement={arrangement} inst={inst} />
      <Staff song={song} arrangement={arrangement} inst={inst.id} open={settings.staff} onToggle={(staff) => set({ staff })} />
      <Recordings song={song.id} />
      <ArtCredit of={art} />
    </main>
  )
}

export function SongPractice({ song, mode, options }: { song: Song; mode: SongMode; options: string }) {
  useWakeLock()
  usePracticeClock(false)
  const [task] = useState<Task>(() => {
    const bars = partFrom(options, barsOf(song))
    const together = togetherFrom(options)
    const speed = mode === 'slow' ? speedFrom(options) : undefined
    return { kind: 'song', ref: song.id, mode, ...(speed ? { speed } : {}), ...(bars ? { bars } : {}), ...(together ? { together } : {}), record: new URLSearchParams(options).has('gravar') }
  })
  return (
    <Exercise
      task={task}
      header={<><Back label="Sair da música" leave /><span className="chip">{song.title}</span></>}
      nextLabel="Concluir"
      onNext={back}
    />
  )
}
