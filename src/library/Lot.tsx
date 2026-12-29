import { Back } from '../components/Back.tsx'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../components/Icon.tsx'
import { Roll } from '../components/Roll.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { Tip } from '../components/Tip.tsx'
import { choicesOf, printOf, type Choice, type Found, type Source } from '../import/batch.ts'
import { NOTHING, startReading } from '../import/reader.ts'
import type { Song } from '../music/song.ts'
import { put } from '../store/db.ts'
import { useStore } from '../store/store.tsx'
import './trazer.css'
import { useHear } from './useHear.ts'
import { Voices } from './Voices.tsx'

const VIEWS = { all: 'Para guardar', doubt: 'Vale conferir', twin: 'Repetidas', failed: 'Não abriram' }
type View = keyof typeof VIEWS
/** O que a pessoa mudou na lista. A leitura continua chegando por baixo. */
interface Change { title?: string; author?: string; choice?: Choice }

const NOBODY = 'Autor não informado'
const many = (n: number, one: string, more: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : more}`
const doubtful = (f: Found, c?: Change) => !c?.choice && f.unsure || (c?.choice ?? f).fit.missing > (c?.choice ?? f).fit.notes * 0.08

/** A conferência de muitas músicas: elas aparecem conforme são lidas, e só entram no app quando a pessoa guarda. */
export function Lot({ sources, onBack, onSaved }: { sources: Source[]; onBack: () => void; onSaved: (only: Song | null) => void }) {
  const { instrument: inst, songs: own, reload } = useStore()
  const [read, setRead] = useState(NOTHING)
  const [changes, setChanges] = useState<ReadonlyMap<string, Change>>(new Map())
  const [out, setOut] = useState<string[]>([])
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set())
  const [view, setView] = useState<View>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [saving, setSaving] = useState<'' | 'busy' | 'failed'>('')
  const reading = useRef<ReturnType<typeof startReading> | null>(null)
  const hear = useHear()
  // O instrumento não muda no meio desta tela; as notas que cabem valem para ele.
  const [player] = useState(inst)
  useEffect(() => {
    const r = startReading(sources, player, setRead)
    reading.current = r
    return r.drop
  }, [sources, player])

  const songOf = (f: Found): Song => {
    const c = changes.get(f.song.id)
    const song = c?.choice?.song ?? f.song
    return { ...song, title: c?.title ?? f.song.title, author: c?.author ?? f.song.author }
  }
  const mine = useMemo(() => new Map(own.map((s) => [printOf(s), s.title])), [own])
  const lists = useMemo(() => {
    const removed = new Set(out)
    const first = new Map<string, string>()
    const twins = new Map<string, string>()
    const all: Found[] = []
    const twin: Found[] = []
    for (const f of read.found) {
      const same = f.print ? mine.has(f.print) ? 'Você já tem esta' : first.has(f.print) ? `Igual a ${first.get(f.print)}` : '' : ''
      if (f.print && !first.has(f.print)) first.set(f.print, f.song.title)
      if (removed.has(f.song.id)) continue
      if (same) twins.set(f.song.id, same)
      if (same && !kept.has(f.song.id)) twin.push(f)
      else all.push(f)
    }
    return { all, twin, twins, doubt: all.filter((f) => doubtful(f, changes.get(f.song.id))) }
  }, [read.found, out, kept, mine, changes])

  const change = (id: string, c: Change) => setChanges((m) => new Map(m).set(id, { ...m.get(id), ...c }))
  const save = async () => {
    setSaving('busy')
    hear.stop()
    reading.current?.finish()
    const now = Date.now()
    const songs = lists.all.map(songOf).map((s) => ({ ...s, title: s.title.trim() || 'Sem título', author: s.author.trim() || NOBODY }))
    try {
      // Uma gravação só: ou entram todas, ou nenhuma. A primeira da lista fica no topo de Minhas.
      await put('song', songs.map((song, i) => ({ id: song.id, song, updated: now - i })))
    } catch {
      return setSaving('failed')
    }
    await reload()
    onSaved(songs.length === 1 ? songs[0]! : null)
  }
  const leave = () => {
    if (!lists.all.length || confirm(`Sair sem guardar ${many(lists.all.length, 'música', 'músicas')}?`)) onBack()
  }

  const count: Record<View, number> = { all: lists.all.length, doubt: lists.doubt.length, twin: lists.twin.length, failed: read.failed.length }
  const shown: View = count[view] || view === 'all' ? view : 'all'
  const looked = read.found.find((f) => f.song.id === open)
  const empty = read.over && !count.all && !count.twin
  const row = (f: Found) => {
    const song = songOf(f)
    const { id, title } = song
    const on = hear.on === id
    const { fit } = changes.get(id)?.choice ?? f
    const twin = lists.twins.get(id)
    const flag = shown === 'twin' ? twin : fit.missing > 0 ? many(fit.missing, 'nota não cabe', 'não cabem') : doubtful(f, changes.get(id)) ? 'confira a faixa' : f.guessed ? 'ritmo provisório' : ''
    return (
      <article className="song lot-row">
        <div className="record-art"><SongCover song={song} size="row" /><button className="listen" data-on={on} aria-label={`${on ? 'Parar' : 'Ouvir'} ${title}`} onClick={() => void hear.toggle(id, song)}><Icon name={on ? 'pause' : 'play'} fill /></button></div>
        <div className="lot-name">
          <input aria-label="Título" value={title} maxLength={120} onChange={(e) => change(id, { title: e.target.value })} />
          <button onClick={() => setOpen(id)}>
            <span className="unseen">Detalhes de {title}. </span>
            {shown !== 'twin' && <span>{[song.author !== NOBODY && song.author, fit.key, many(fit.notes, 'nota', 'notas')].filter(Boolean).join(', ')}</span>}
            {flag && <b>{flag}</b>}
            <Icon name="forward" />
          </button>
        </div>
        {shown === 'twin' && <button className="quiet" onClick={() => setKept((k) => new Set(k).add(id))}>Incluir</button>}
        <Tip text="Tirar da lista"><button className="round" aria-label={`Tirar ${title}`} onClick={() => { if (on) hear.stop(); setOut((o) => [...o, id]) }}><Icon name="close" /></button></Tip>
      </article>
    )
  }

  return (
    <main className="page add lot">
      <header className="builder-head field-band bleed">
        <Back onClick={leave} />
        <h1>{empty ? 'Nada para guardar' : !read.over ? 'Lendo as músicas' : many(count.all, 'música', 'músicas')}</h1>
        {!read.over && (
          <div className="lot-progress">
            <span role="progressbar" aria-label="Lendo" aria-valuemin={0} aria-valuemax={read.total} aria-valuenow={read.done}><i style={{ scale: `${read.total ? read.done / read.total : 0} 1` }} /></span>
            <p><b>{read.total ? `${read.done} de ${read.total}` : 'Abrindo'}</b><span>{read.path.split('/').at(-1)}</span></p>
            <button className="quiet" onClick={() => reading.current?.finish()}>Parar aqui</button>
          </div>
        )}
      </header>
      <p className="unseen" role="status">{read.over && read.found.length > 0 && `Li ${many(read.found.length, 'música', 'músicas')}.${count.failed ? ` ${many(count.failed, 'arquivo não abriu', 'arquivos não abriram')}.` : ''}`}</p>
      {read.full && <p className="problem">São músicas demais para uma vez só. Guarde estas e traga o resto depois.</p>}
      {saving === 'failed' && <p className="problem" role="alert">Não consegui guardar, e nada foi gravado. Pode faltar espaço no aparelho: tire algumas da lista e tente de novo.</p>}
      {empty && !count.failed && <p>Não achei MIDI, MusicXML, ABC nem tablatura no que você trouxe.</p>}
      {empty && <div className="actions"><button className="primary" onClick={onBack}>Escolher de novo</button></div>}
      {(['doubt', 'twin', 'failed'] as const).some((v) => count[v] > 0) && (
        <div className="chips" role="group" aria-label="O que mostrar">
          {(Object.keys(VIEWS) as View[]).map((v) => (v === 'all' || count[v] > 0) && <button key={v} className="chip-button" aria-pressed={v === shown} onClick={() => setView(v)}>{VIEWS[v]} <small>{count[v]}</small></button>)}
        </div>
      )}
      {shown === 'failed'
        ? <Roll label={VIEWS.failed} items={read.failed.map((f) => ({ id: f.path, ...f }))}>{(f) => <div className="lot-failed"><strong>{f.path.split('/').at(-1)}</strong><span>{f.why}</span></div>}</Roll>
        : <Roll label={VIEWS[shown]} items={lists[shown].map((f) => ({ id: f.song.id, f }))}>{({ f }) => row(f)}</Roll>}
      {read.over && read.skipped > 0 && <p className="hint">{many(read.skipped, 'arquivo de outro tipo ficou', 'arquivos de outro tipo ficaram')} de fora.</p>}
      {(count.all > 0 || out.length > 0) && (
        <footer className="lot-bar bleed">
          <button className="primary" disabled={!count.all || saving === 'busy'} onClick={() => void save()}>
            {count.all === 1 && read.over ? <><Icon name="play" fill />Ver tocando</> : saving === 'busy' ? 'Guardando' : `Guardar ${many(count.all, 'música', 'músicas')}`}
          </button>
          {out.length > 0 && <button className="quiet" onClick={() => setOut((o) => o.slice(0, -1))}>Desfazer</button>}
        </footer>
      )}
      {looked && (
        <Details key={looked.song.id} found={looked} song={songOf(looked)} hear={hear} load={() => choicesOf(sources, looked, player)} onClose={() => { hear.stop(); setOpen(null) }} onChange={(c) => change(looked.song.id, c)}>
          <p className="hint">{looked.path}</p>
        </Details>
      )}
    </main>
  )
}

interface DetailsProps {
  found: Found
  song: Song
  hear: ReturnType<typeof useHear>
  load: () => Promise<Choice[]>
  onChange: (c: Change) => void
  onClose: () => void
  children: ReactNode
}

/** Nome, artista e faixa de uma música. O arquivo só é reaberto aqui, quando a pessoa quer trocar. */
function Details({ found, song, hear, load, onChange, onClose, children }: DetailsProps) {
  const [choices, setChoices] = useState<Choice[]>([])
  const [failed, setFailed] = useState(false)
  const first = useRef(load)
  useEffect(() => {
    if (found.voices < 2) return
    let on = true
    first.current().then((c) => on && setChoices(c), () => on && setFailed(true))
    return () => { on = false }
  }, [found.voices])
  // O foco não vai para o nome: no celular, abriria o teclado por cima das faixas.
  const done = useRef<HTMLButtonElement>(null)
  useEffect(() => done.current?.focus(), [])
  const same = (c: Choice) => c.song.notes.length === song.notes.length && c.song.notes.every((n, i) => n.midi === song.notes[i]!.midi && n.start === song.notes[i]!.start)
  return (
    <Sheet title={song.title || 'Sem título'} onClose={onClose}>
      <div className="preview-names">
      <label className="field"><span>Nome</span><input value={song.title} maxLength={120} onChange={(e) => onChange({ title: e.target.value })} /></label>
      <label className="field"><span>Artista</span><input value={song.author === NOBODY ? '' : song.author} maxLength={120} onChange={(e) => onChange({ author: e.target.value || NOBODY })} /></label>
      </div>
      {choices.length > 1 && <Voices choices={choices} at={choices.findIndex(same)} hear={hear} onPick={(i) => { hear.stop(); onChange({ choice: choices[i]! }) }} />}
      {failed && <p className="problem">Não consegui reabrir o arquivo para mostrar as outras faixas. Ele pode ter mudado de lugar.</p>}
      {children}
      <div className="actions"><button ref={done} className="primary" onClick={onClose}>Pronto</button></div>
    </Sheet>
  )
}
