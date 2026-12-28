import { useEffect, useId, useRef, useState } from 'react'
import { FEELS, NOTE_LIMIT, type Feel } from '../store/db.ts'
import { useStore } from '../store/store.tsx'
import './daynote.css'

const HINT = { gaita: 'O furo 3 ainda dobra', flauta: 'Menos ar no Dó grave', escaleta: 'Passar o polegar sem pressa' } as const

/**
 * Como foi o dia, em um toque, e uma frase para o próximo treino. Guarda sozinho: quem acabou
 * de tocar não deveria procurar um botão de salvar. `open` já mostra a linha de escrever.
 */
export function DayNote({ day, ask, open = false }: { day: string; ask: string; open?: boolean }) {
  const { notes, saveNote, instrument } = useStore()
  const note = notes.find((n) => n.id === day)
  const [text, setText] = useState(note?.text ?? '')
  const id = useId()
  const latest = useRef({ text, saved: note?.text ?? '' })
  latest.current = { text, saved: note?.text ?? '' }
  const keep = () => {
    const { text: now, saved } = latest.current
    if (now.trim() !== saved) saveNote(day, { text: now.trim() })
  }
  // Sair da tela com o campo aberto também guarda.
  const last = useRef(keep)
  last.current = keep
  useEffect(() => () => last.current(), [])
  return (
    <div className="day-note">
      <div className="feel">
      <span aria-hidden="true">{ask}</span>
      <div className="segmented" role="group" aria-label={ask}>
        {(Object.keys(FEELS) as Feel[]).map((f) => (
          <button key={f} aria-pressed={note?.feel === f} onClick={() => saveNote(day, { feel: note?.feel === f ? null : f })}>{FEELS[f]}</button>
        ))}
      </div>
      </div>
      {(open || note) && (
        <label className="field" htmlFor={id}>
          <span>O que vale lembrar no próximo treino?</span>
          <input id={id} value={text} maxLength={NOTE_LIMIT} enterKeyHint="done" autoComplete="off" placeholder={HINT[instrument.id]}
            onChange={(e) => setText(e.target.value)} onBlur={keep} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        </label>
      )}
    </div>
  )
}
