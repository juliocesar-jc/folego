import { useState } from 'react'
import { partnersOf, roundOf, type Together } from '../music/duet.ts'
import { INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import type { Song } from '../music/song.ts'
import { go } from '../router.ts'
import { useStore } from '../store/store.tsx'
import { Photo } from './Photo.tsx'
import './ensemble.css'

/** Dueto, trio e recital: a música deixa de ser exercício e vira apresentação. */
export function PlayTogether({ song, chords }: { song: Song; chords: boolean }) {
  const { settings, set, instrument: inst } = useStore()
  const [{ part, trio }, choose] = useState<Together>({ part: 'melody', trio: false })
  const [second, third] = partnersOf(inst.id)
  const round = roundOf(song.id) !== null
  const start = (mode: 'learn' | 'slow' | 'play') => go(`musica/${song.id}/${mode}/grupo=${trio ? 'trio' : 'dueto'}${part === 'second' ? '&voz=2' : ''}`)
  const cast: { of: InstrumentId; role: string; on: boolean; you?: true }[] = [
    { of: second, role: part === 'melody' ? (round ? 'Entra depois' : 'Segunda voz') : 'Melodia', on: true },
    { of: inst.id, role: part === 'melody' ? 'Você, na melodia' : round ? 'Você, entrando depois' : 'Você, na segunda voz', on: true, you: true },
    { of: third, role: 'Notas longas', on: trio },
  ]
  return (
    <section className="together" aria-labelledby="together">
      <div className="together-play">
        <h2 id="together">Toque com alguém</h2>
        <ul className="cast">
          {cast.map((c) => <li key={c.of} className={`${c.on ? 'on' : ''} ${c.you ? 'you' : ''}`}><span aria-hidden="true"><Photo of={c.of} /></span><strong>{INSTRUMENTS[c.of].name}</strong><small>{c.on ? c.role : 'Fora desta vez'}</small></li>)}
        </ul>
        <div className="together-pick">
          <div className="segmented" role="group" aria-label="Quantos tocam">
            <button aria-pressed={!trio} onClick={() => choose({ part, trio: false })}>Dueto</button>
            <button aria-pressed={trio} disabled={!chords} onClick={() => choose({ part, trio: true })}>Trio</button>
          </div>
          <div className="segmented" role="group" aria-label="O que você toca">
            <button aria-pressed={part === 'melody'} onClick={() => choose({ part: 'melody', trio })}>Melodia</button>
            <button aria-pressed={part === 'second'} onClick={() => choose({ part: 'second', trio })}>{round ? 'Entrar depois' : 'Segunda voz'}</button>
          </div>
        </div>
        {settings.headphones ? (
          <div className="actions">
            <button className="primary" onClick={() => start('play')}>Tocar {trio ? 'em trio' : 'em dueto'}</button>
            <button className="quiet" onClick={() => start('slow')}>Ritmo lento</button>
            {part === 'second' && <button className="quiet" onClick={() => start('learn')}>Aprender esta voz</button>}
          </div>
        ) : (
          <div className="actions">
            <button className="primary" onClick={() => set({ headphones: true })}>Estou com fone</button>
            <p className="hint">Sem fone, o microfone ouviria os outros instrumentos no lugar do seu.</p>
          </div>
        )}
      </div>
      <button className="encore" onClick={(e) => go(`musica/${song.id}/recital`, e.currentTarget)}>
        <span className="encore-stage" aria-hidden="true"><Photo of={inst.id} /></span>
        <span><strong>Recital</strong><span>A música inteira, uma vez, com a luz apagada. No fim, a gravação e o cartaz da noite.</span></span>
      </button>
    </section>
  )
}
