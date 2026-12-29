import { useEffect, useRef, useState, type ReactNode } from 'react'
import { getAudio } from '../audio/context.ts'
import { DOUBT, type Doubt } from '../audio/melody.ts'
import { playNotes, type Player } from '../audio/synth.ts'
import type { Written } from '../audio/written.ts'
import { Icon } from '../components/Icon.tsx'
import type { Song } from '../music/song.ts'
import { songOf, type About, type Draft } from './draft.ts'
import { keepRecording, type Recording } from './recording.ts'
import { doubtOf, draftFrom, reliable, SURE } from './sung.ts'
import { HeardLine } from './VoiceLine.tsx'
import './cantar.css'

export interface HeardProps {
  written: Written
  origin: string
  about: About
  /** Sem nome escolhido antes, a música ganha este. */
  fallback: string
  /** O que dizer quando não dá para confiar. */
  advice: Record<Doubt, string>
  /** Aviso que não impede de continuar. */
  note?: string
  again: ReactNode
  /** O som escutado, para conferir nota por nota. Fica só na memória. */
  audio?: Recording | undefined
  onWatch: (song: Song) => void
  onEdit: (draft: Draft) => void
}

/** O resultado de escutar: as notas, ou a verdade de que elas não prestam. */
export function HeardStage({ written, origin, about, fallback, advice, note, again, audio, onWatch, onEdit }: HeardProps) {
  const [title, setTitle] = useState(about.title || fallback)
  const [lit, setLit] = useState(-1)
  const player = useRef<Player | null>(null)
  useEffect(() => () => player.current?.stop(), [])

  if (!reliable(written)) {
    return (
      <div className="sing-center">
        <h1>Não vou inventar notas</h1>
        <p role="alert">{advice[doubtOf(written)]}</p>
        <div className="actions">{again}</div>
      </div>
    )
  }
  const { notes, beats } = written
  const listen = async () => {
    player.current?.stop()
    if (lit >= 0) return setLit(-1)
    const beat = 60 / beats.bpm
    const context = await getAudio()
    const first = beats.spots[0]!.start
    player.current = playNotes(context, notes.map((n, i) => ({ midi: n.midi, from: (beats.spots[i]!.start - first) * beat, seconds: beats.spots[i]!.beats * beat })), setLit)
  }
  const draft = () => draftFrom(written, origin, { ...about, title: title.trim() || fallback })
  const doubts = notes.filter((n) => n.sure < DOUBT).length
  const correct = () => {
    const made = draft()
    if (audio) keepRecording(made.id, audio)
    onEdit(made)
  }
  return (
    <div className="sing-result">
      <h1>Achei {notes.length} notas</h1>
      <p>{written.trust < SURE || note ? `${note ?? ''} ${written.trust < SURE ? 'Alguns trechos ficaram incertos. Confira ouvindo.' : ''}`.trim() : `Andamento perto de ${beats.bpm} batidas por minuto. Ouça para conferir; o tom é ajustado para o seu instrumento.`}</p>
      <div className="sing-canvas"><HeardLine written={written} lit={lit} /></div>
      {doubts > 0 && <p className="doubt-count"><i className="doubt-shape" aria-hidden="true">?</i>{doubts === 1 ? '1 nota ficou em dúvida, tracejada no desenho.' : `${doubts} notas ficaram em dúvida, tracejadas no desenho.`}</p>}
      {!about.title && <label className="field"><span>Nome</span><input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></label>}
      <div className="actions">
        <button className="primary" onClick={() => onWatch(songOf(draft()))}><Icon name="eye" />Ver tocando</button>
        <button className="quiet" onClick={correct}><Icon name="edit" />{doubts > 1 ? `Conferir ${doubts} notas` : doubts ? 'Conferir 1 nota' : 'Corrigir no editor'}</button>
        <button className="quiet" onClick={() => void listen()}><Icon name={lit >= 0 ? 'pause' : 'sound'} />{lit >= 0 ? 'Parar' : 'Ouvir'}</button>
        {again}
      </div>
    </div>
  )
}
