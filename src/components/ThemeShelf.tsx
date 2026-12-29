import { isBaroque, nameIn } from '../content/barroca.ts'
import { themeStates } from '../coach/progress.ts'
import { ART } from '../content/art.ts'
import { themeLessons, themesOf, type Theme } from '../content/lessons.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'
import { Rail } from './Rail.tsx'
import { Ring } from './Ring.tsx'
import { Art } from './SongCover.tsx'
import './themes.css'

export const artOfTheme = (t: Theme) => ART.find((a) => a.id === t.art) ?? ART[0]!

/** Quantas lições do tema já foram feitas. As que vieram da trilha principal também contam. */
export function useThemeProgress(theme: Theme) {
  const { attempts } = useStore()
  const lessons = themeLessons(theme)
  const states = themeStates(attempts, theme)
  const done = lessons.filter((l) => ['done', 'mastered'].includes(states.get(l.id)!)).length
  return { lessons, states, done, next: lessons.find((l) => states.get(l.id) === 'open') ?? null }
}

/** Um cartaz por tema, lado a lado, como na entrada de uma sala de concerto. */
export function ThemeShelf() {
  const { instrument, coach } = useStore()
  return (
    <section className="themes">
      <h2>Trilhas por tema</h2>
      <p>Cursos curtos para chegar logo no que você quer tocar.</p>
      <Rail label="Trilhas por tema">{themesOf(instrument.id).map((t) => <li key={t.id}><Poster theme={t} followed={coach.theme === t.id} /></li>)}</Rail>
    </section>
  )
}

function Poster({ theme, followed }: { theme: Theme; followed: boolean }) {
  const art = artOfTheme(theme)
  const { lessons, done } = useThemeProgress(theme)
  const { instrument: inst } = useStore()
  return (
    <button className="poster" style={{ '--ground': art.ground } as React.CSSProperties} onClick={() => go(`tema/${theme.id}`)}>
      <Art of={art} />
      <span className="poster-text">
        <strong>{theme.name}</strong>
        <span>{nameIn(theme.text, isBaroque(inst))}</span>
        <span className="poster-foot">
          {followed ? <b>No seu treino do dia</b> : done === 0 ? <span>{lessons.length} lições</span> : <span>{done === lessons.length ? 'Curso completo' : `${done} de ${lessons.length} lições`}</span>}
          {done > 0 && <Ring value={done / lessons.length}>{done}</Ring>}
        </span>
      </span>
    </button>
  )
}
