import { isBaroque, nameIn } from '../content/barroca.ts'
import { Back } from '../components/Back.tsx'
import { useEffect, useMemo } from 'react'
import { LessonArt } from '../components/BlockArt.tsx'
import { Icon } from '../components/Icon.tsx'
import { Rail } from '../components/Rail.tsx'
import { useRoom } from '../components/room.ts'
import { SongCard } from '../components/SongCard.tsx'
import { Art } from '../components/SongCover.tsx'
import { artOfTheme, useThemeProgress } from '../components/ThemeShelf.tsx'
import type { Lesson, Theme } from '../content/lessons.ts'
import { readyItems } from '../library/items.ts'
import { songReport, type LessonState } from '../coach/progress.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'

const KIND: Record<Lesson['exercise']['kind'], string> = {
  drill: 'Técnica', song: 'Música', tap: 'Ritmo', jam: 'Tocar livre', read: 'Leitura', breath: 'Respiração',
}
const STATE: Partial<Record<LessonState, string>> = { done: 'Feita', mastered: 'Dominada', open: 'Próxima' }

/** Um tema: a obra na parede, a próxima lição no botão, o caminho e o que se leva dele. */
export function ThemePage({ theme }: { theme: Theme }) {
  const { settings, set, attempts, instrument: inst } = useStore()
  const art = artOfTheme(theme)
  const { lessons, states, done, next } = useThemeProgress(theme)
  const followed = settings.themes[theme.instrument] === theme.id
  const songs = useMemo(() => {
    const items = new Map(readyItems(inst).map((i) => [i.id, i]))
    return theme.songs.flatMap((id) => items.get(id) ?? [])
  }, [inst, theme])
  useRoom(art.ground)
  // Abrir o tema de um instrumento é pegar esse instrumento.
  useEffect(() => {
    if (settings.instrument !== theme.instrument) set({ instrument: theme.instrument })
  }, [settings.instrument, theme.instrument, set])
  if (settings.instrument !== theme.instrument) return null

  const follow = () => {
    const { [theme.instrument]: _, ...others } = settings.themes
    set({ themes: followed ? others : { ...others, [theme.instrument]: theme.id } })
  }
  return (
    <main className="page theme-page">
      <header className="theme-hero">
        <Back />
        <figure>
          <span className="framed"><Art of={art} size="big" /></span>
          <figcaption><cite>{art.work}</cite>{[art.artist, art.year].filter(Boolean).map((x) => `, ${x}`).join('')}</figcaption>
        </figure>
        <div>
          <h1>{theme.name}</h1>
          <p>{nameIn(theme.text, isBaroque(inst))}</p>
          <div className="theme-steps" role="img" aria-label={`${done} de ${lessons.length} lições feitas`}>
            {lessons.map((l) => <i key={l.id} className={states.get(l.id)} />)}
          </div>
          <p className="theme-count">{done === 0 ? `${lessons.length} lições. ${theme.level < 1 ? 'Dá para começar do zero.' : `Bom a partir do nível ${theme.level} da trilha principal.`}` : next ? `${done} de ${lessons.length} lições feitas` : 'Curso completo. As músicas do fim são suas.'}</p>
          <div className="actions">
            {next && <button className="primary" onClick={() => go(`licao/${next.id}`)}>{done ? 'Continuar' : 'Começar'}<span className="unseen"> com {next.title}</span></button>}
            {(next || followed) && <button className="quiet" aria-pressed={followed} onClick={follow}><Icon name={followed ? 'check' : 'plus'} />{followed ? 'No treino do dia' : 'Pôr no treino do dia'}</button>}
          </div>
          <p className="theme-follow" role="status">{followed ? 'As lições novas do seu treino vêm deste tema. No fim dele, a trilha principal continua de onde parou.' : ''}</p>
        </div>
      </header>

      <section className="theme-path">
        <h2>O caminho</h2>
        <ol>
          {lessons.map((l, i) => {
            const state = states.get(l.id)!
            return (
              <li key={l.id}>
                <button className={`theme-stop ${state}`} onClick={() => go(`licao/${l.id}`)}>
                  <span className="theme-number">{i + 1}</span>
                  <span className="theme-art" aria-hidden="true"><LessonArt lesson={l} inst={inst} /></span>
                  <span className="theme-what"><strong>{l.title}</strong><span>{nameIn(l.goal, isBaroque(inst))}</span></span>
                  <span className="theme-state">{state === 'done' || state === 'mastered' ? <Icon name="check" /> : null}{STATE[state] ?? KIND[l.exercise.kind]}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="theme-end">
        <div>
          <h2>No fim, você vai</h2>
          <ul>{theme.able.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
        <div>
          <h2>E vai tocar</h2>
          <Rail label="Músicas ao alcance no fim">{songs.map((i) => <li key={i.id}><SongCard item={i} note={{ text: `Nível ${i.level}`, mine: false, stars: songReport(i.id, attempts, inst.id).stars }} /></li>)}</Rail>
        </div>
      </section>
    </main>
  )
}
