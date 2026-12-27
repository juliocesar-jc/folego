import { useEffect, useMemo, useRef, useState } from 'react'
import { fitOf, knownSkills } from '../coach/reach.ts'
import { Icon } from '../components/Icon.tsx'
import { SongCover } from '../components/SongCover.tsx'
import { SKILLS } from '../content/lessons.ts'
import { tuneChoices } from '../import/batch.ts'
import type { Tune } from '../import/tune.ts'
import { INSTRUMENTS } from '../music/instrument.ts'
import { barsOf, type Song } from '../music/song.ts'
import { useStore } from '../store/store.tsx'
import { newId, type About } from './draft.ts'
import './trazer.css'
import { useHear } from './useHear.ts'
import { Voices } from './Voices.tsx'

interface Props {
  tune: Tune
  origin: string
  /** Nome e autor escolhidos na busca valem mais que os do arquivo. */
  about?: About
  /** O nome conferido no índice de músicas famosas, que chega um instante depois. */
  better?: Promise<About | null>
  /** Guarda e abre o instrumento tocando. */
  onWatch?: (song: Song) => void
  onSave: (song: Song) => void
  onEdit: (song: Song) => void
  onCancel: () => void
}

const NONE: About = { title: '', author: '' }

/** Mostra o que veio do arquivo antes de guardar: qual voz, que nível pede e se cabe no instrumento. */
export function Preview({ tune, origin, about = NONE, better, onWatch, onSave, onEdit, onCancel }: Props) {
  const { instrument: inst, attempts } = useStore()
  const hear = useHear()
  const [id] = useState(newId)
  const [at, setAt] = useState(0)
  const [title, setTitle] = useState(about.title || tune.title.trim())
  const [author, setAuthor] = useState(() => [about.author, tune.artist, tune.author.trim()].find((a) => a && a !== 'Autor não informado') ?? '')
  // Quem já mexeu no nome sabe mais do que o índice.
  const touched = useRef(false)
  useEffect(() => {
    let on = true
    void better?.then((b) => {
      if (!on || !b || touched.current) return
      setTitle(b.title)
      setAuthor(b.author === 'Autor não informado' ? '' : b.author)
    })
    return () => { on = false }
  }, [better])
  const choices = useMemo(() => tuneChoices(tune, id, { title: '', artist: '' }, inst, origin), [tune, id, inst, origin])
  const chosen = choices[at]?.song

  if (!chosen) {
    return (
      <section className="card">
        <h1>Não encontrei uma melodia</h1>
        <p>O arquivo abriu, mas nenhuma voz tem notas suficientes. Tente outro arquivo da mesma música.</p>
        <div className="actions"><button className="primary" onClick={onCancel}>Escolher outro</button></div>
      </section>
    )
  }
  const song = (): Song => ({ ...chosen, title: title.trim() || 'Sem título', author: author.trim() || 'Autor não informado' })
  const { arrangement, level, needs } = fitOf(chosen, inst)
  const known = knownSkills(attempts)
  const missing = needs.filter((n) => !known.has(n))
  const on = hear.on === `${id}/${at}`
  return (
    <section className="preview">
      <div className="record-art">
        <i className="vinyl" aria-hidden="true" /><SongCover song={chosen} size="card" />
        <button className="listen" data-on={on} aria-label={on ? 'Parar' : 'Ouvir'} onClick={() => void hear.toggle(`${id}/${at}`, chosen)}><Icon name={on ? 'pause' : 'play'} fill /></button>
      </div>
      <div className="preview-main">
        <h1>{choices[at]!.chance < 0.7 && at === 0 ? 'Confira a melodia' : 'Encontrei a melodia'}</h1>
        <div className="preview-names">
          <label className="field"><span>Nome</span><input value={title} maxLength={120} onChange={(e) => { touched.current = true; setTitle(e.target.value) }} /></label>
          <label className="field"><span>Artista</span><input value={author} maxLength={120} onChange={(e) => { touched.current = true; setAuthor(e.target.value) }} /></label>
        </div>
        <div className="actions">
          {onWatch && <button className="primary" onClick={() => onWatch(song())}><Icon name="play" fill />Ver tocando</button>}
          <button className={onWatch ? 'quiet' : 'primary'} onClick={() => onSave(song())}>Guardar música</button>
          <button className="quiet" onClick={() => onEdit(song())}>Ajustar no editor</button>
          {!onWatch && <button className="quiet" onClick={onCancel}>Cancelar</button>}
        </div>
      </div>
      <ul className="facts">
        <li>{arrangement.notes.length} notas em {barsOf(chosen)} compassos, a {chosen.bpm} batidas por minuto.</li>
        <li>Nível {level} {INSTRUMENTS[inst.id].the.replace('a ', 'na ')}{missing.length ? `. Falta aprender: ${missing.map((n) => SKILLS[n].name.toLowerCase()).join(', ')}` : '. Está ao seu alcance'}.</li>
        {arrangement.transposed !== 0 && <li>Mudei o tom para a melodia caber no instrumento.</li>}
        {arrangement.missing > 0 && <li><strong>{arrangement.missing} {arrangement.missing === 1 ? 'nota não cabe' : 'notas não cabem'}, mesmo mudando o tom.</strong> {arrangement.missing === 1 ? 'Ela fica' : 'Elas ficam'} de fora, ou você ajusta no editor.</li>}
      </ul>
      {choices.length > 1 && <Voices choices={choices} at={at} onPick={(i) => { hear.stop(); setAt(i) }} hear={hear} />}
      <p className="hint">Fica só com você, para estudo. Não aparece para outras pessoas.</p>
    </section>
  )
}
