import { useMemo, useState } from 'react'
import { fitOf, knownSkills } from '../coach/reach.ts'
import { SKILLS } from '../content/lessons.ts'
import { rankParts, toSong, ImportError, type Tune } from '../import/tune.ts'
import { INSTRUMENTS } from '../music/instrument.ts'
import { barsOf, type Song } from '../music/song.ts'
import { useStore } from '../store/store.tsx'
import { newId, type About } from './draft.ts'

interface Props {
  tune: Tune
  origin: string
  /** Nome e autor escolhidos na busca valem mais que os do arquivo. */
  about?: About
  onSave: (song: Song) => void
  onEdit: (song: Song) => void
  onCancel: () => void
}

const NONE: About = { title: '', author: '' }

/** Mostra o que veio do arquivo antes de guardar: qual voz, que nível pede e se cabe no instrumento. */
export function Preview({ tune, origin, about = NONE, onSave, onEdit, onCancel }: Props) {
  const { instrument: inst, attempts } = useStore()
  const parts = useMemo(() => rankParts(tune.parts), [tune])
  const [at, setAt] = useState(0)
  const [title, setTitle] = useState(about.title || tune.title.trim())
  const [id] = useState(newId)
  const song = useMemo(() => {
    try {
      return parts[at] ? { ...toSong(tune, parts[at], { id, origin }), title: title.trim() || 'Sem título', ...(about.author ? { author: about.author } : {}) } : null
    } catch (e) {
      if (e instanceof ImportError) return null
      throw e
    }
  }, [tune, parts, at, id, origin, title, about.author])

  if (!song) {
    return (
      <section className="card">
        <h1>Não encontrei uma melodia</h1>
        <p>O arquivo abriu, mas nenhuma voz tem notas suficientes. Tente outro arquivo da mesma música.</p>
        <div className="actions"><button className="primary" onClick={onCancel}>Escolher outro</button></div>
      </section>
    )
  }
  const { arrangement, level, needs } = fitOf(song, inst)
  const known = knownSkills(attempts)
  const missing = needs.filter((n) => !known.has(n))
  return (
    <section className="card preview">
      <h1>Encontrei a melodia</h1>
      <label className="field"><span>Nome</span><input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></label>
      {parts.length > 1 && (
        <label className="field"><span>Voz para tocar</span>
          <select value={at} onChange={(e) => setAt(Number(e.target.value))}>
            {parts.map((p, i) => <option key={i} value={i}>{p.name.trim() || `Voz ${i + 1}`}, {p.notes.length} notas{i === 0 ? ' (sugerida)' : ''}</option>)}
          </select>
        </label>
      )}
      <ul className="facts">
        <li>{arrangement.notes.length} notas em {barsOf(song)} compassos, a {song.bpm} batidas por minuto.</li>
        <li>Nível {level} {INSTRUMENTS[inst.id].the.replace('a ', 'na ')}{missing.length ? `. Falta aprender: ${missing.map((n) => SKILLS[n].name.toLowerCase()).join(', ')}` : '. Está ao seu alcance'}.</li>
        {arrangement.transposed !== 0 && <li>Mudei o tom para a melodia caber no instrumento.</li>}
        {arrangement.missing > 0 && <li><strong>{arrangement.missing} notas não cabem, mesmo mudando o tom.</strong> Elas ficam de fora, ou você ajusta no editor.</li>}
      </ul>
      <p className="hint">Esta música fica só com você, para estudo. Ela não aparece para outras pessoas.</p>
      <div className="actions">
        <button className="primary" onClick={() => onSave(song)}>Guardar música</button>
        <button className="quiet" onClick={() => onEdit(song)}>Ajustar no editor</button>
        <button className="quiet" onClick={onCancel}>Cancelar</button>
      </div>
    </section>
  )
}
