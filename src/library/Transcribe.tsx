import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Microphone } from '../audio/microphone.ts'
import { Icon } from '../components/Icon.tsx'
import { InstrumentView } from '../components/InstrumentView.tsx'
import type { Instrument, Play } from '../music/instrument.ts'
import { heardKey, heardPlays } from '../practice/heard.ts'
import type { Item } from './draft.ts'
import { Transcriber } from './transcriber.ts'

interface Props {
  mic: Microphone
  inst: Instrument
  onDone: (items: Item[], bpm: number) => void
  onCancel: () => void
}

/** Ouve a melodia e anota as notas. O áudio é analisado na hora e não é guardado. */
export function Transcribe({ mic, inst, onDone, onCancel }: Props) {
  const [on, setOn] = useState(false)
  const [lit, setLit] = useState<Play[]>([])
  const [found, setFound] = useState<string[]>([])
  const writer = useRef<Transcriber | null>(null)

  useEffect(() => {
    if (!on) return
    const t = new Transcriber(inst)
    writer.current = t
    let shown = ''
    return mic.listen(inst, (r) => {
      t.push(r.heard, r.attack, performance.now() / 1000)
      if (heardKey(r.heard) !== shown) {
        shown = heardKey(r.heard)
        setLit(heardPlays(inst, r.heard))
      }
      setFound((f) => (f.length === t.notes.length ? f : t.notes.map((n) => n.tab?.replace('-', '−') ?? String(n.midi))))
    })
  }, [on, mic, inst])

  const finish = useCallback(() => {
    setOn(false)
    const { items, bpm } = writer.current!.finish(performance.now() / 1000)
    onDone(items, bpm)
  }, [onDone])
  const names = useMemo(() => found.slice(-10), [found])

  return (
    <section className="transcribe">
      <h1>{on ? 'Pode tocar' : 'Toque a sua melodia'}</h1>
      <p>{on ? 'Vou anotando. Termine quando acabar.' : 'Uma nota por vez, em um lugar silencioso. Depois você corrige o que eu ouvir errado.'}</p>
      <div className="harp-holder"><InstrumentView inst={inst} lit={lit} /></div>
      <p className="heard-notes" aria-live="off">{on && (found.length ? `${found.length} notas${inst.id === 'gaita' ? `: ${names.join('  ')}` : ''}` : 'Ouvindo')}</p>
      <div className="actions">
        {on
          ? <button className="primary" disabled={found.length < 2} onClick={finish}>Terminar e corrigir</button>
          : <button className="primary" onClick={() => setOn(true)}><Icon name="sound" />Começar a anotar</button>}
        <button className="quiet" onClick={onCancel}>Cancelar</button>
      </div>
    </section>
  )
}
