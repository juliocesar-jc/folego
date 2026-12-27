import { useCallback, useEffect, useState } from 'react'
import { goalOf } from '../coach/plan.ts'
import { nextMode, songReport, type SongMode } from '../coach/progress.ts'
import { fitOf, knownSkills } from '../coach/reach.ts'
import { FavButton } from '../components/FavButton.tsx'
import { Icon, Stars } from '../components/Icon.tsx'
import { coverField, SongCover } from '../components/SongCover.tsx'
import { Staff } from '../components/Staff.tsx'
import { TabSheet } from '../components/TabSheet.tsx'
import { lessonsOf, SKILLS, drillById } from '../content/lessons.ts'
import { INSTRUMENTS } from '../music/instrument.ts'
import { barsOf, type Song } from '../music/song.ts'
import { Exercise } from '../practice/Exercise.tsx'
import { MODE_NAME, type Task } from '../practice/task.ts'
import { useWakeLock } from '../practice/wakelock.ts'
import { Listen } from '../player.tsx'
import { back, go } from '../router.ts'
import { db, type Recording } from '../store/db.ts'
import { usePracticeClock, useStore } from '../store/store.tsx'

const MODES: { mode: SongMode; text: string }[] = [
  { mode: 'learn', text: 'A tablatura espera a nota certa' },
  { mode: 'slow', text: 'No metrônomo, a 60% da velocidade' },
  { mode: 'play', text: 'No andamento normal, valendo recorde' },
]
const PART = 4
/** O fundo do cartaz: a cor da capa, escura o bastante para o texto branco. */
export const ground = (field: string) => `color-mix(in oklab, ${field} 34%, #071a15)`

export function SongPage({ song }: { song: Song }) {
  const { attempts, coach, settings, set, today, instrument: inst, removeSong } = useStore()
  const [bars, setBars] = useState<[number, number] | undefined>()
  const [record, setRecord] = useState(false)
  const { arrangement, needs } = fitOf(song, inst)
  const report = songReport(song.id, attempts, inst.id)
  const suggested = nextMode(song.id, attempts, inst.id)
  const best = { learn: report.learn, slow: report.slow, play: report.record }
  const total = barsOf(song)
  const parts = Array.from({ length: Math.ceil(total / PART) }, (_, i): [number, number] => [i * PART, Math.min(total, i * PART + PART)])
  const known = knownSkills(attempts)
  const missing = needs.filter((n) => !known.has(n))
  const lessonFor = (skill: string) => lessonsOf(inst.id).find((l) => l.exercise.kind === 'drill' && drillById(l.exercise.drill).skill === skill)

  const start = (mode: SongMode) => {
    const query = new URLSearchParams({ ...(bars ? { de: String(bars[0]), ate: String(bars[1]) } : {}), ...(record && mode === 'play' && !bars ? { gravar: '1' } : {}) })
    go(`musica/${song.id}/${mode}${query.size ? `/${query}` : ''}`)
  }

  return (
    <main className="page song-page">
      <header className="song-hero" style={{ '--ground': ground(coverField(song)) } as React.CSSProperties}>
        <button className="round" aria-label="Voltar" onClick={back}><Icon name="back" /></button>
        <div className="record-art"><i className="vinyl" aria-hidden="true" /><SongCover song={song} /><Listen id={song.id} title={song.title} /></div>
        <div>
          <h1>{song.title}</h1>
          <p>{song.author}. {song.origin}. {INSTRUMENTS[inst.id].name}.</p>
          <Stars count={report.stars} />
          <div className="actions">
            <button className="primary" onClick={() => start(suggested)}><Icon name="play" fill />Treinar</button>
            <button className="quiet" onClick={() => go(`musica/${song.id}/ver`)}><Icon name="eye" />Ver tocando</button>
            <FavButton wide song={{ id: song.id, title: song.title, artist: song.author }} />
          </div>
        </div>
      </header>
      {arrangement.missing > 0 && (
        <p className="problem" role="status">
          {arrangement.missing} {arrangement.missing === 1 ? 'nota não existe' : 'notas não existem'} neste instrumento, mesmo mudando o tom. Elas ficaram de fora da melodia.
        </p>
      )}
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
      <section className="modes">
        {MODES.map(({ mode, text }, i) => (
          <button key={mode} className={`option ${mode === suggested ? 'suggested' : ''}`} onClick={() => start(mode)}>
            <span className="step-mark" aria-hidden="true">{(best[mode] ?? 0) >= 80 ? <Icon name="check" /> : i + 1}</span>
            <strong>{MODE_NAME[mode]}</strong>
            <span>{text}</span>
            <small>{best[mode] !== null ? `Melhor: ${best[mode]}` : mode === suggested ? 'Comece por aqui' : 'Ainda não tentou'}</small>
          </button>
        ))}
      </section>
      <section className="card song-options">
        <label className="field">
          <span>Trecho</span>
          <select value={bars ? bars[0] : ''} onChange={(e) => setBars(e.target.value === '' ? undefined : parts.find((p) => p[0] === Number(e.target.value)))}>
            <option value="">Música inteira</option>
            {parts.map((p) => <option key={p[0]} value={p[0]}>Compassos {p[0] + 1} a {p[1]}</option>)}
          </select>
        </label>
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
              removeSong(song.id)
              go('musicas')
            }}>Apagar</button>
          </div>
        )}
      </section>
      <TabSheet arrangement={arrangement} inst={inst.id} />
      <Staff song={song} arrangement={arrangement} inst={inst.id} open={settings.staff} onToggle={(staff) => set({ staff })} />
      <Recordings song={song.id} />
    </main>
  )
}

export function Recordings({ song }: { song?: string }) {
  const [list, setList] = useState<(Recording & { url: string })[]>([])
  const load = useCallback(async () => {
    const rows = await (song ? db.recordings.where('song').equals(song).toArray() : db.recordings.toArray())
    setList((old) => {
      old.forEach((r) => URL.revokeObjectURL(r.url))
      return rows.toSorted((a, b) => b.at - a.at).map((r) => ({ ...r, url: URL.createObjectURL(r.audio) }))
    })
  }, [song])
  useEffect(() => void load().catch(() => setList([])), [load])
  if (!list.length) return null
  return (
    <section className="card">
      <h2>Suas gravações</h2>
      <p className="hint">Compare a mais antiga com a mais nova.</p>
      <ul className="recordings">
        {list.map((r) => (
          <li key={r.id}>
            <span>{new Date(r.at).toLocaleDateString('pt-BR')}, nota {r.score}</span>
            <audio controls preload="none" src={r.url} />
            <button className="round" aria-label="Apagar gravação" onClick={() => confirm('Apagar esta gravação?') && void db.recordings.delete(r.id).then(load)}><Icon name="trash" /></button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function SongPractice({ song, mode, options }: { song: Song; mode: SongMode; options: string }) {
  useWakeLock()
  usePracticeClock(false)
  const [task] = useState<Task>(() => {
    const q = new URLSearchParams(options)
    const total = barsOf(song)
    const [from, to] = [Number(q.get('de')), Number(q.get('ate'))]
    const valid = Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to > from && to <= total
    return { kind: 'song', ref: song.id, mode, ...(valid ? { bars: [from, to] as [number, number] } : {}), record: q.has('gravar') }
  })
  return (
    <Exercise
      task={task}
      header={<><button className="round" aria-label="Sair da música" onClick={back}><Icon name="close" /></button><span className="chip">{song.title}</span></>}
      nextLabel="Concluir"
      onNext={back}
    />
  )
}
