import { useMemo, useState } from 'react'
import { goalOf } from '../coach/plan.ts'
import { songReport } from '../coach/progress.ts'
import { distance, fitOf, knownSkills, type Distance, type Fit } from '../coach/reach.ts'
import { Icon, Stars } from '../components/Icon.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { SKILLS } from '../content/lessons.ts'
import { allSongs } from '../content/songs.ts'
import { INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import { STYLES, type Song, type Style } from '../music/song.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'

export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const GROUPS: Record<Distance, { name: string; text: string }> = {
  near: { name: 'Ao seu alcance', text: 'Você já tem tudo o que elas pedem' },
  step: { name: 'Uma técnica nova', text: 'Falta aprender só uma coisa' },
  far: { name: 'Mais à frente', text: 'Pedem duas técnicas novas ou mais' },
}
const FIRST = 12

/** Sites que não permitem trazer o conteúdo para dentro do app: só abrimos a busca neles. */
export function outsideLinks(query: string, inst: InstrumentId): { name: string; url: string }[] {
  const q = encodeURIComponent(query)
  const what = { gaita: 'tablatura gaita diatônica', flauta: 'partitura flauta doce soprano', escaleta: 'partitura escaleta' }[inst]
  return [
    { name: 'Google', url: `https://www.google.com/search?q=${q}+${encodeURIComponent(what)}` },
    ...(inst === 'gaita' ? [{ name: 'HarpTabs', url: `https://www.google.com/search?q=site%3Aharptabs.com+${q}` }] : []),
    { name: 'MuseScore', url: `https://musescore.com/sheetmusic?text=${q}` },
    { name: 'The Session', url: `https://thesession.org/tunes/search?q=${q}` },
    { name: 'Musica Brasilis', url: `https://www.google.com/search?q=site%3Amusicabrasilis.org.br+${q}` },
    { name: 'IMSLP', url: `https://imslp.org/index.php?search=${q}` },
    { name: 'YouTube', url: `https://www.youtube.com/results?search_query=${q}+${encodeURIComponent(INSTRUMENTS[inst].name.toLowerCase())}` },
  ]
}

interface Row extends Fit {
  song: Song
  missing: string[]
}

export function Songs() {
  const { attempts, coach, songs: own, instrument: inst } = useStore()
  const [query, setQuery] = useState('')
  const [style, setStyle] = useState<Style | null>(null)
  const [open, setOpen] = useState<Distance[]>([])
  const goal = goalOf(coach)

  const rows = useMemo<Record<Distance, Row[]>>(() => {
    const known = knownSkills(attempts)
    const out: Record<Distance, Row[]> = { near: [], step: [], far: [] }
    for (const song of allSongs()) {
      const fit = fitOf(song, inst)
      const missing = fit.needs.filter((n) => !known.has(n)).map((n) => SKILLS[n].name.toLowerCase())
      const far = fit.arrangement.missing > 0 ? 'far' : distance(fit.needs, known)
      out[far].push({ song, ...fit, missing })
    }
    for (const list of Object.values(out)) list.sort((a, b) => a.level - b.level || Number(b.song.own ?? false) - Number(a.song.own ?? false))
    return out
    // `own` entra porque muda o que allSongs devolve.
  }, [attempts, inst, own])

  const match = ({ song }: Row) => (!style || song.style === style) && plain(`${song.title} ${song.author} ${song.origin}`).includes(plain(query.trim()))
  const found = Object.values(rows).flat().filter(match).length
  const styles = (Object.keys(STYLES) as Style[]).filter((s) => s !== 'propria' || own.length > 0)
  const searching = query.trim() !== ''

  return (
    <div className="songs">
      <header className="page-head">
        <h1>Músicas</h1>
        <label className="search"><Icon name="search" /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nome, autor ou origem" aria-label="Buscar música" /></label>
        <button className="primary" onClick={() => go('adicionar')}><Icon name="plus" />Adicionar</button>
      </header>
      <div className="chips" role="group" aria-label="Estilo">
        <button className="chip-button" aria-pressed={!style} onClick={() => setStyle(null)}>Todos</button>
        {styles.map((s) => <button key={s} className="chip-button" aria-pressed={style === s} onClick={() => setStyle(style === s ? null : s)}>{STYLES[s]}</button>)}
      </div>
      {(Object.keys(GROUPS) as Distance[]).map((g) => {
        const list = rows[g].filter(match)
        if (!list.length) return null
        const all = open.includes(g) || searching
        return (
          <section key={g}>
            <h2>{GROUPS[g].name} <small>{list.length}</small></h2>
            <p className="hint">{GROUPS[g].text}</p>
            <ul className="shelf">
              {(all ? list : list.slice(0, FIRST)).map(({ song: s, missing, arrangement }) => {
                const r = songReport(s.id, attempts, inst.id)
                const note = s.id === goal ? 'Música da meta' : r.record !== null ? `Recorde ${r.record}`
                  : arrangement.missing ? `${arrangement.missing} notas fora do alcance` : missing.length ? `Pede ${missing.slice(0, 2).join(' e ')}` : STYLES[s.style]
                return (
                  <li key={s.id}>
                    <button className="record" onClick={() => go(`musica/${s.id}`)}>
                      <SongCover song={s} />
                      <strong>{s.title}</strong>
                      <span>{s.author === 'Tradicional' ? s.origin : s.author}</span>
                      <small className={s.id === goal || r.record !== null ? 'mine-note' : ''}>{note}{r.stars > 0 && <Stars count={r.stars} />}</small>
                    </button>
                  </li>
                )
              })}
            </ul>
            {!all && list.length > FIRST && <button className="link" onClick={() => setOpen([...open, g])}>Ver as {list.length}</button>}
          </section>
        )
      })}
      {searching && (
        <section className="card">
          <h2>{found ? 'Procurar também em outros sites' : `Não tenho “${query.trim()}” aqui`}</h2>
          <p>Eles abrem fora do app. Achou uma tablatura ou um arquivo MIDI, MusicXML ou ABC? Traga para cá e pratique com o microfone.</p>
          <div className="actions">
            {outsideLinks(query.trim(), inst.id).map((l) => <a key={l.name} className="quiet" target="_blank" rel="noreferrer" href={l.url}>{l.name}<Icon name="out" /></a>)}
          </div>
          <div className="actions"><button className="primary" onClick={() => go('adicionar')}>Adicionar a minha</button></div>
          {!found && (
            <>
              <h2>Enquanto isso, livres e ao seu alcance</h2>
              <ul className="song-list">
                {rows.near.slice(0, 4).map(({ song: s }) => (
                  <li key={s.id}><button className="song" onClick={() => go(`musica/${s.id}`)}><SongCover song={s} /><span><strong>{s.title}</strong><span>{s.origin}</span></span></button></li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  )
}
