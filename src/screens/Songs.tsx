import { useMemo, useState } from 'react'
import { goalOf } from '../coach/plan.ts'
import { songReport } from '../coach/progress.ts'
import { distance, fitOf, knownSkills, type Distance, type Fit } from '../coach/reach.ts'
import { Icon, Stars } from '../components/Icon.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { SKILLS } from '../content/lessons.ts'
import { allSongs } from '../content/songs.ts'
import { WorldResults, WishList } from '../library/World.tsx'
import { STYLES, type Song, type Style } from '../music/song.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'
import { plain } from '../text.ts'

const GROUPS: Record<Distance, { name: string; text: string }> = {
  near: { name: 'Ao seu alcance', text: 'Você já tem tudo o que elas pedem' },
  step: { name: 'Uma técnica nova', text: 'Falta aprender só uma coisa' },
  far: { name: 'Mais à frente', text: 'Pedem duas técnicas novas ou mais' },
}
const FIRST = 12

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
        <label className="search"><Icon name="search" /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Qualquer música ou artista" aria-label="Buscar música" /></label>
        <button className="primary" onClick={() => go('adicionar')}><Icon name="plus" />Adicionar</button>
      </header>
      {!searching && <WishList />}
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
      <WorldResults query={query} inst={inst.id} found={found} near={rows.near.slice(0, 4).map((r) => r.song)} />
    </div>
  )
}
