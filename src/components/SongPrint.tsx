import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { toAbc } from '../music/abc.ts'
import type { Arrangement } from '../music/arrange.ts'
import { INSTRUMENTS, type Instrument } from '../music/instrument.ts'
import { barsOf, type Song } from '../music/song.ts'
import { Icon } from './Icon.tsx'
import './songprint.css'

const HARP = 'Gaita em'

/**
 * A música em uma folha A4: pauta com o furo, ou o nome da nota, embaixo de cada uma.
 * A folha só existe enquanto imprime, fora da página, para o papel não herdar nada da tela.
 */
export function SongPrint({ song, arrangement, inst }: { song: Song; arrangement: Arrangement; inst: Instrument }) {
  const [on, setOn] = useState(false)
  const [failed, setFailed] = useState(false)
  const paper = useRef<HTMLDivElement>(null)
  const abc = useMemo(() => (on ? toAbc(song, arrangement, inst.id, true) : null), [on, song, arrangement, inst])
  useEffect(() => {
    if (!on) return
    let live = true
    const close = () => setOn(false)
    const show = async () => {
      if (abc && paper.current) {
        const { default: abcjs } = await import('abcjs')
        if (!live || !paper.current) return
        abcjs.renderAbc(paper.current, abc.replace('\n', '\n%%staffsep 70\n'), {
          responsive: 'resize', staffwidth: 700, add_classes: true, paddingtop: 0, paddingbottom: 0, paddingleft: 0, paddingright: 0,
          // A letra do app entra pelo CSS; aqui só importa o tamanho, que decide o espaço entre as notas.
          format: { vocalfont: `Arial ${inst.id === 'gaita' ? 14 : 11} bold` },
        })
      }
      await document.fonts.ready
      if (!live) return
      addEventListener('afterprint', close, { once: true })
      print()
    }
    show().catch(() => {
      if (!live) return
      setFailed(true)
      setOn(false)
    })
    return () => {
      live = false
      removeEventListener('afterprint', close)
    }
  }, [on, abc])
  return (
    <>
      <button className="quiet" disabled={on} onClick={() => { setFailed(false); flushSync(() => setOn(true)) }}><Icon name="print" />{inst.id === 'gaita' ? 'Imprimir com tablatura' : 'Imprimir partitura'}</button>
      {failed && <p role="alert">Não consegui preparar a folha. Verifique a internet e tente de novo.</p>}
      {on && createPortal(
        <article className="print-song" aria-hidden="true">
          <header>
            <h1>{song.title}</h1>
            <p>{song.author}</p>
            <p>{inst.id === 'gaita' ? `${HARP} ${inst.harp.key}` : INSTRUMENTS[inst.id].name}, {Math.round(song.bpm / (song.pulse ?? 1))} bpm</p>
          </header>
          {abc ? <div ref={paper} className="print-staff" /> : <PrintTab arrangement={arrangement} />}
          <footer>
            {inst.id === 'gaita' && <p>4 soprar, −4 aspirar. Um risco depois do número pede bend.</p>}
            {inst.id === 'flauta' && <p>A flauta soprano soa uma oitava acima do que está escrito.</p>}
            <p>{song.origin}. Fôlego.</p>
          </footer>
        </article>, document.body)}
    </>
  )
}

/** Ritmo que não cabe em figuras simples: compassos com o que tocar, na proporção do tempo. */
function PrintTab({ arrangement: { notes, beatsPerBar, beats } }: { arrangement: Arrangement }) {
  return (
    <ol className="print-tab">
      {Array.from({ length: barsOf({ beats, beatsPerBar }) }, (_, bar) => (
        <li key={bar}>{notes.filter((n) => n.start >= bar * beatsPerBar - 0.01 && n.start < (bar + 1) * beatsPerBar - 0.01).map((n) => <b key={n.start} style={{ flexGrow: n.beats }}>{n.label}</b>)}</li>
      ))}
    </ol>
  )
}
